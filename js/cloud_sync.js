/**
 * Gestionnaire de synchronisation Cloud Firebase (Auth Google + Cloud Firestore).
 * Synchronise automatiquement entre PC et téléphone :
 *  - Les statistiques globales & évaluations de cartes (StatsTracker)
 *  - Les sessions d'apprentissage Quizlet (LearnStore / IndexedDB)
 *
 * Fonctionne en mode "local-first" : l'application reste 100 % utilisable hors-ligne
 * ou sans Firebase configuré.
 */

class CloudSyncManager {
  constructor() {
    this.CUSTOM_CONFIG_KEY = "anki_firebase_custom_config_v1";
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.initialized = false;
    this.unsubscribeStats = null;
    this.authListeners = [];
    this.statusListeners = [];
    this._lastLocalPushAt = 0;
  }

  /**
   * Retourne la configuration Firebase active (custom localStorage ou js/firebase_config.js).
   */
  getConfig() {
    try {
      const raw = localStorage.getItem(this.CUSTOM_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (this._isValidConfigObj(parsed)) return parsed;
      }
    } catch (e) {}

    if (window.ANKI_FIREBASE_CONFIG && this._isValidConfigObj(window.ANKI_FIREBASE_CONFIG)) {
      return window.ANKI_FIREBASE_CONFIG;
    }
    return null;
  }

  _isValidConfigObj(cfg) {
    if (!cfg || typeof cfg !== "object") return false;
    const apiKey = String(cfg.apiKey || "").trim();
    const projectId = String(cfg.projectId || "").trim();
    if (!apiKey || !projectId) return false;
    if (apiKey.includes("REMPLACER") || projectId.includes("REMPLACER")) return false;
    return true;
  }

  isConfigured() {
    return this.getConfig() !== null;
  }

  saveCustomConfig(configObj) {
    if (!this._isValidConfigObj(configObj)) {
      throw new Error("Configuration Firebase invalide (apiKey et projectId requis).");
    }
    localStorage.setItem(this.CUSTOM_CONFIG_KEY, JSON.stringify(configObj));
  }

  clearCustomConfig() {
    localStorage.removeItem(this.CUSTOM_CONFIG_KEY);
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

  /**
   * Initialise Firebase si configuré et si le SDK est chargé.
   */
  async init() {
    if (this.initialized) return true;

    const config = this.getConfig();
    if (!config) {
      this._emitStatus("unconfigured", "Cloud non configuré");
      return false;
    }

    if (typeof window.firebase === "undefined") {
      console.warn("SDK Firebase non chargé (mode hors-ligne).");
      this._emitStatus("offline", "Hors-ligne");
      return false;
    }

    try {
      this.app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
      this.auth = firebase.auth();
      this.db = firebase.firestore();

      // Activer la persistance hors-ligne Firestore si supportée
      try {
        await this.db.enablePersistence({ synchronizeTabs: true });
      } catch (err) {
        // Ignore les erreurs multi-onglets ou navigateur privé
      }

      this.initialized = true;

      this.auth.onAuthStateChanged((user) => {
        this.user = user || null;
        if (this.user) {
          this._emitStatus("connected", `Connecté (${this.user.email || this.user.displayName || "Google"})`);
        } else {
          this.stopRealtimeListeners();
          this._emitStatus("signed_out", "Non connecté");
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
      if (!ok) throw new Error("Firebase n'est pas encore configuré.");
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      const result = await this.auth.signInWithPopup(provider);
      return result.user;
    } catch (err) {
      // Sur mobile ou si le popup est bloqué, bascule sur la redirection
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
    if (this.unsubscribeStats) {
      this.unsubscribeStats();
      this.unsubscribeStats = null;
    }
  }

  /**
   * Convertit un nom de paquet en identifiant de document Firestore sûr.
   */
  _docIdFromDeckName(deckName) {
    const str = String(deckName || "default");
    // Encodage base64url déterministe + troncature sûre
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 120);
    } catch (e) {
      return encodeURIComponent(str).replace(/%/g, "_").slice(0, 120);
    }
  }

  // =========================================================================
  // 1. SYNCHRONISATION DES STATISTIQUES (StatsTracker)
  // =========================================================================

  _statsDocRef() {
    if (!this.db || !this.user) return null;
    return this.db.collection("users").doc(this.user.uid).collection("progress").doc("stats");
  }

  /**
   * Fusionne intelligemment les stats locales et cloud sans perdre de progression.
   */
  mergeStats(localData, cloudData) {
    if (!cloudData) return localData;
    if (!localData) return cloudData;

    const mergedDaily = { ...(localData.dailyActivity || {}) };
    Object.entries(cloudData.dailyActivity || {}).forEach(([day, count]) => {
      mergedDaily[day] = Math.max(mergedDaily[day] || 0, Number(count) || 0);
    });

    const localUpdated = localData.updatedAt || 0;
    const cloudUpdated = cloudData.updatedAt || 0;
    const newer = cloudUpdated >= localUpdated ? cloudData : localData;
    const older = cloudUpdated >= localUpdated ? localData : cloudData;

    const mergedCardRatings = {
      ...(older.cardRatings || {}),
      ...(newer.cardRatings || {}),
    };

    const mergedRatings = { 1: 0, 2: 0, 3: 0, 4: 0 };
    [1, 2, 3, 4].forEach((k) => {
      mergedRatings[k] = Math.max(
        (localData.ratings && localData.ratings[k]) || 0,
        (cloudData.ratings && cloudData.ratings[k]) || 0
      );
    });

    const localDate = localData.lastActiveDate || "";
    const cloudDate = cloudData.lastActiveDate || "";
    let lastActiveDate = localDate >= cloudDate ? localDate : cloudDate;
    if (!lastActiveDate) lastActiveDate = null;

    let streak = 0;
    if (localDate === cloudDate) {
      streak = Math.max(localData.streak || 0, cloudData.streak || 0);
    } else {
      streak = localDate > cloudDate ? (localData.streak || 0) : (cloudData.streak || 0);
    }

    return {
      streak,
      lastActiveDate,
      ratings: mergedRatings,
      cardRatings: mergedCardRatings,
      dailyActivity: mergedDaily,
      updatedAt: Math.max(localUpdated, cloudUpdated, Date.now()),
    };
  }

  async pushStats(statsData) {
    const ref = this._statsDocRef();
    if (!ref) return false;

    try {
      this._emitStatus("syncing", "Synchronisation...");
      const payload = {
        ...statsData,
        updatedAt: Date.now(),
      };
      this._lastLocalPushAt = payload.updatedAt;
      await ref.set(payload, { merge: true });
      this._emitStatus("synced", "Synchronisé");
      return true;
    } catch (err) {
      console.error("Erreur pushStats Firestore :", err);
      this._emitStatus("error", "Erreur synchro");
      return false;
    }
  }

  async pullAndMergeStats(localData) {
    const ref = this._statsDocRef();
    if (!ref) return localData;

    try {
      this._emitStatus("syncing", "Récupération cloud...");
      const snap = await ref.get();
      if (snap.exists) {
        const cloudData = snap.data();
        const merged = this.mergeStats(localData, cloudData);
        // Pousse la version fusionnée si le local avait des données plus récentes
        if ((localData.updatedAt || 0) > (cloudData.updatedAt || 0)) {
          await ref.set(merged, { merge: true });
        }
        this._emitStatus("synced", "Synchronisé");
        return merged;
      } else {
        // Première connexion : initialise le cloud avec les données locales
        await this.pushStats(localData);
        return localData;
      }
    } catch (err) {
      console.error("Erreur pullAndMergeStats Firestore :", err);
      this._emitStatus("error", "Erreur synchro");
      return localData;
    }
  }

  subscribeStats(onRemoteUpdate) {
    this.stopRealtimeListeners();
    const ref = this._statsDocRef();
    if (!ref) return;

    this.unsubscribeStats = ref.onSnapshot(
      (snap) => {
        if (!snap.exists) return;
        const data = snap.data();
        // Évite de ré-appliquer notre propre écriture immédiate
        if (data.updatedAt && data.updatedAt === this._lastLocalPushAt) return;
        onRemoteUpdate(data);
        this._emitStatus("synced", "Synchronisé");
      },
      (err) => {
        console.warn("Erreur listener temps réel Firestore :", err);
      }
    );
  }

  // =========================================================================
  // 2. SYNCHRONISATION DES SESSIONS QUIZLET (LearnStore)
  // =========================================================================

  _sessionsColRef() {
    if (!this.db || !this.user) return null;
    return this.db.collection("users").doc(this.user.uid).collection("sessions");
  }

  async pushSession(deckName, sessionData) {
    const col = this._sessionsColRef();
    if (!col) return false;
    try {
      this._emitStatus("syncing", "Sauvegarde session...");
      const docId = this._docIdFromDeckName(deckName);
      await col.doc(docId).set(
        {
          ...sessionData,
          deckName,
          lastUpdated: sessionData.lastUpdated || Date.now(),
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

  async pullSession(deckName) {
    const col = this._sessionsColRef();
    if (!col) return null;
    try {
      const docId = this._docIdFromDeckName(deckName);
      const snap = await col.doc(docId).get();
      return snap.exists ? snap.data() : null;
    } catch (err) {
      console.warn("Erreur pullSession Firestore :", err);
      return null;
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
   * Synchronise bidirectionnellement toutes les sessions locales (IndexedDB) avec Firestore.
   */
  async syncAllSessions(learnStore) {
    const col = this._sessionsColRef();
    if (!col || !learnStore) return;

    try {
      this._emitStatus("syncing", "Synchro des sessions...");
      const [localSessions, cloudSnap] = await Promise.all([
        learnStore.getAllSessions(),
        col.get(),
      ]);

      const localMap = new Map();
      localSessions.forEach((s) => {
        if (s && s.deckName) localMap.set(s.deckName, s);
      });

      const cloudMap = new Map();
      cloudSnap.forEach((doc) => {
        const d = doc.data();
        if (d && d.deckName) cloudMap.set(d.deckName, d);
      });

      const allDeckNames = new Set([...localMap.keys(), ...cloudMap.keys()]);

      for (const name of allDeckNames) {
        const local = localMap.get(name);
        const cloud = cloudMap.get(name);

        if (cloud && (!local || (cloud.lastUpdated || 0) > (local.lastUpdated || 0))) {
          await learnStore.saveSession(name, cloud);
        } else if (local && (!cloud || (local.lastUpdated || 0) > (cloud.lastUpdated || 0))) {
          await this.pushSession(name, local);
        }
      }
      this._emitStatus("synced", "Synchronisé");
    } catch (err) {
      console.error("Erreur syncAllSessions :", err);
      this._emitStatus("error", "Erreur synchro");
    }
  }
}

window.CloudSyncManager = CloudSyncManager;
