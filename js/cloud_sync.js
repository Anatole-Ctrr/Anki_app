/**
 * Gestionnaire de synchronisation Cloud Firebase (Auth Google + Cloud Firestore).
 * Synchronise en temps réel les sessions d'apprentissage Quizlet (connues / à revoir)
 * entre PC et téléphone, en mode local-first.
 */

class CloudSyncManager {
  constructor() {
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.initialized = false;
    this.unsubscribeSessions = null;
    this.authListeners = [];
    this.statusListeners = [];
    this._localPushTimestamps = new Map();
  }

  getConfig() {
    const cfg = window.ANKI_FIREBASE_CONFIG;
    if (!cfg || typeof cfg !== "object") return null;
    const apiKey = String(cfg.apiKey || "").trim();
    const projectId = String(cfg.projectId || "").trim();
    if (!apiKey || !projectId || apiKey.includes("REMPLACER") || projectId.includes("REMPLACER")) {
      return null;
    }
    return cfg;
  }

  isConfigured() {
    return this.getConfig() !== null;
  }

  onAuthChange(cb) {
    this.authListeners.push(cb);
    if (this.initialized) cb(this.user);
  }

  onStatusChange(cb) {
    this.statusListeners.push(cb);
  }

  _emitStatus(state, message = "") {
    this.statusListeners.forEach((cb) => {
      try {
        cb(state, message);
      } catch (e) {}
    });
  }

  _emitAuth(user) {
    this.authListeners.forEach((cb) => {
      try {
        cb(user);
      } catch (e) {}
    });
  }

  async init() {
    if (this.initialized) return true;

    const config = this.getConfig();
    if (!config) {
      this._emitStatus("unconfigured", "Cloud non configuré");
      return false;
    }

    if (typeof window.firebase === "undefined") {
      this._emitStatus("offline", "Mode hors-ligne");
      return false;
    }

    try {
      this.app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
      this.auth = firebase.auth();
      this.db = firebase.firestore();

      try {
        await this.db.enablePersistence({ synchronizeTabs: true });
      } catch (e) {
        // Multi-onglet ou navigation privée : on continue sans bloquer
      }

      this.initialized = true;

      this.auth.onAuthStateChanged((user) => {
        this.user = user || null;
        if (this.user) {
          this._emitStatus("synced", `Connecté (${this.user.email || this.user.displayName || "Google"})`);
        } else {
          this.stopRealtimeListeners();
          this._emitStatus("signed_out", "Local uniquement");
        }
        this._emitAuth(this.user);
      });

      return true;
    } catch (err) {
      console.error("Erreur d'initialisation Firebase :", err);
      this._emitStatus("error", err.message);
      return false;
    }
  }

  async signInWithGoogle() {
    if (!this.initialized) {
      const ok = await this.init();
      if (!ok) throw new Error("Firebase n'est pas configuré.");
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      const result = await this.auth.signInWithPopup(provider);
      return result.user;
    } catch (err) {
      if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") {
        await this.auth.signInWithRedirect(provider);
        return null;
      }
      throw err;
    }
  }

  async signOut() {
    this.stopRealtimeListeners();
    if (this.auth) {
      await this.auth.signOut();
    }
    this.user = null;
  }

  stopRealtimeListeners() {
    if (this.unsubscribeSessions) {
      this.unsubscribeSessions();
      this.unsubscribeSessions = null;
    }
  }

  _docIdFromDeckName(deckName) {
    const str = String(deckName || "default");
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 120);
    } catch (e) {
      return encodeURIComponent(str).replace(/%/g, "_").slice(0, 120);
    }
  }

  _sessionsColRef() {
    if (!this.db || !this.user) return null;
    return this.db.collection("users").doc(this.user.uid).collection("sessions");
  }

  async pushSession(deckName, sessionData) {
    const col = this._sessionsColRef();
    if (!col) return false;
    try {
      this._emitStatus("syncing", "Synchronisation...");
      const docId = this._docIdFromDeckName(deckName);
      const ts = sessionData.lastUpdated || Date.now();
      this._localPushTimestamps.set(deckName, ts);

      await col.doc(docId).set(
        {
          deckName,
          knownIds: Array.isArray(sessionData.knownIds) ? sessionData.knownIds : [],
          unknownIds: Array.isArray(sessionData.unknownIds) ? sessionData.unknownIds : [],
          roundNumber: sessionData.roundNumber || 1,
          totalCards: sessionData.totalCards || 0,
          lastUpdated: ts,
        },
        { merge: true }
      );
      this._emitStatus("synced", "Synchronisé");
      return true;
    } catch (err) {
      console.error("Erreur pushSession Firestore :", err);
      this._emitStatus("error", "Erreur synchro");
      return false;
    }
  }

  async deleteSession(deckName) {
    const col = this._sessionsColRef();
    if (!col) return false;
    try {
      const docId = this._docIdFromDeckName(deckName);
      await col.doc(docId).delete();
      return true;
    } catch (err) {
      console.warn("Erreur deleteSession Firestore :", err);
      return false;
    }
  }

  /**
   * Synchronise toutes les sessions locales (IndexedDB) avec Firestore.
   * Retourne une Map deckName -> session à jour.
   */
  async syncAllSessions(learnStore) {
    const col = this._sessionsColRef();
    const result = new Map();
    if (!learnStore) return result;

    const localSessions = await learnStore.getAllSessions();
    localSessions.forEach((s) => {
      if (s && s.deckName) result.set(s.deckName, s);
    });

    if (!col) return result;

    try {
      this._emitStatus("syncing", "Récupération Cloud...");
      const cloudSnap = await col.get();
      const cloudMap = new Map();
      cloudSnap.forEach((doc) => {
        const d = doc.data();
        if (d && d.deckName) cloudMap.set(d.deckName, d);
      });

      const allNames = new Set([...result.keys(), ...cloudMap.keys()]);
      for (const name of allNames) {
        const local = result.get(name);
        const cloud = cloudMap.get(name);

        if (cloud && (!local || (cloud.lastUpdated || 0) > (local.lastUpdated || 0))) {
          await learnStore.saveSession(name, cloud);
          result.set(name, cloud);
        } else if (local && (!cloud || (local.lastUpdated || 0) > (cloud.lastUpdated || 0))) {
          await this.pushSession(name, local);
        }
      }

      this._emitStatus("synced", "Synchronisé");
    } catch (err) {
      console.error("Erreur syncAllSessions :", err);
      this._emitStatus("error", "Erreur synchro");
    }

    return result;
  }

  /**
   * Écoute en temps réel les sessions modifiées depuis un autre appareil (PC <-> téléphone).
   */
  subscribeSessions(learnStore, onRemoteUpdate) {
    this.stopRealtimeListeners();
    const col = this._sessionsColRef();
    if (!col) return;

    this.unsubscribeSessions = col.onSnapshot(
      async (snapshot) => {
        const updatedSessions = [];
        for (const change of snapshot.docChanges()) {
          if (change.type !== "added" && change.type !== "modified") continue;
          const data = change.doc.data();
          if (!data || !data.deckName) continue;

          // Ignore notre propre écriture locale immédiate
          const lastLocalTs = this._localPushTimestamps.get(data.deckName);
          if (lastLocalTs && data.lastUpdated === lastLocalTs) continue;

          const local = await learnStore.getSession(data.deckName).catch(() => null);
          if (!local || (data.lastUpdated || 0) > (local.lastUpdated || 0)) {
            await learnStore.saveSession(data.deckName, data).catch(() => {});
            updatedSessions.push(data);
          }
        }

        if (updatedSessions.length > 0 && typeof onRemoteUpdate === "function") {
          onRemoteUpdate(updatedSessions);
        }
        this._emitStatus("synced", "Synchronisé");
      },
      (err) => {
        console.warn("Erreur listener temps réel Firestore :", err);
      }
    );
  }
}

window.CloudSyncManager = CloudSyncManager;
