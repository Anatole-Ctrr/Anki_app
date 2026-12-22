/**
 * Gestionnaire de synchronisation Cloud Firebase (Auth Google + Cloud Firestore).
 * Synchronise en temps réel entre PC et téléphone :
 *  1. Les sessions d'apprentissage Quizlet (connues / à revoir / cartes supprimées)
 *  2. Les fichiers .apkg de la bibliothèque (avec découpage en chunks si > 550 Ko
 *     et propagation automatique des suppressions via tombstone).
 */

class CloudSyncManager {
  constructor() {
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.initialized = false;
    this.unsubscribeSessions = null;
    this.unsubscribePackages = null;
    this.authListeners = [];
    this.statusListeners = [];
    this._localSessionPushTs = new Map();
    this._localPackagePushTs = new Map();
    // 550 Ko binaire ~= 733 Ko en base64 (confortablement sous la limite 1 Mo / doc Firestore)
    this.CHUNK_BINARY_SIZE = 550 * 1024;
    this.MAX_APKG_BYTES = 15 * 1024 * 1024; // 15 Mo max par paquet dans Firestore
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
    if (this.unsubscribePackages) {
      this.unsubscribePackages();
      this.unsubscribePackages = null;
    }
  }

  _safeDocId(rawKey) {
    const str = String(rawKey || "default");
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 120);
    } catch (e) {
      return encodeURIComponent(str).replace(/%/g, "_").slice(0, 120);
    }
  }

  _uint8ToBase64(uint8) {
    let bin = "";
    const step = 0x8000;
    for (let i = 0; i < uint8.length; i += step) {
      const sub = uint8.subarray(i, i + step);
      bin += String.fromCharCode.apply(null, sub);
    }
    return btoa(bin);
  }

  _base64ToUint8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  // =========================================================================
  // 1. SYNCHRONISATION DES SESSIONS QUIZLET
  // =========================================================================

  _sessionsColRef() {
    if (!this.db || !this.user) return null;
    return this.db.collection("users").doc(this.user.uid).collection("sessions");
  }

  async pushSession(deckName, sessionData) {
    const col = this._sessionsColRef();
    if (!col) return false;
    try {
      this._emitStatus("syncing", "Synchronisation...");
      const docId = this._safeDocId(deckName);
      const ts = sessionData.lastUpdated || Date.now();
      this._localSessionPushTs.set(deckName, ts);

      await col.doc(docId).set(
        {
          deckName,
          knownIds: Array.isArray(sessionData.knownIds) ? sessionData.knownIds : [],
          unknownIds: Array.isArray(sessionData.unknownIds) ? sessionData.unknownIds : [],
          deletedCardIds: Array.isArray(sessionData.deletedCardIds) ? sessionData.deletedCardIds : [],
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
      const docId = this._safeDocId(deckName);
      await col.doc(docId).delete();
      return true;
    } catch (err) {
      console.warn("Erreur deleteSession Firestore :", err);
      return false;
    }
  }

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

  subscribeSessions(learnStore, onRemoteUpdate) {
    if (this.unsubscribeSessions) {
      this.unsubscribeSessions();
      this.unsubscribeSessions = null;
    }
    const col = this._sessionsColRef();
    if (!col) return;

    this.unsubscribeSessions = col.onSnapshot(
      async (snapshot) => {
        const updatedSessions = [];
        for (const change of snapshot.docChanges()) {
          if (change.type !== "added" && change.type !== "modified") continue;
          const data = change.doc.data();
          if (!data || !data.deckName) continue;

          const lastLocalTs = this._localSessionPushTs.get(data.deckName);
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
        console.warn("Erreur listener sessions Firestore :", err);
      }
    );
  }

  // =========================================================================
  // 2. SYNCHRONISATION DES FICHIERS .APKG (BIBLIOTHÈQUE CLOUD)
  // =========================================================================

  _packagesColRef() {
    if (!this.db || !this.user) return null;
    return this.db.collection("users").doc(this.user.uid).collection("packages");
  }

  /**
   * Envoie un fichier .apkg vers Firestore (directement si <= 550 Ko, sinon découpé en chunks).
   */
  async pushPackage(id, name, arrayBuffer, timestamp = Date.now()) {
    const col = this._packagesColRef();
    if (!col || !arrayBuffer) return { ok: false, reason: "not_connected" };

    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.byteLength > this.MAX_APKG_BYTES) {
      return { ok: false, reason: "too_large", maxMb: Math.round(this.MAX_APKG_BYTES / (1024 * 1024)) };
    }

    try {
      this._emitStatus("syncing", `Envoi de ${name}...`);
      const docId = this._safeDocId(id);
      const docRef = col.doc(docId);
      this._localPackagePushTs.set(id, timestamp);

      if (bytes.byteLength <= this.CHUNK_BINARY_SIZE) {
        // Petit paquet : 1 seul document Firestore (ultra-rapide)
        await docRef.set({
          id,
          name,
          timestamp,
          size: bytes.byteLength,
          chunkCount: 1,
          dataBase64: this._uint8ToBase64(bytes),
          deleted: false,
          deletedAt: 0,
        });
      } else {
        // Paquet volumineux : découpage en chunks dans la sous-collection chunks/
        const chunks = [];
        for (let offset = 0; offset < bytes.byteLength; offset += this.CHUNK_BINARY_SIZE) {
          chunks.push(bytes.subarray(offset, offset + this.CHUNK_BINARY_SIZE));
        }

        // Écrit chaque chunk d'abord afin que le document parent ne soit visible qu'une fois complet
        for (let i = 0; i < chunks.length; i++) {
          await docRef.collection("chunks").doc(String(i)).set({
            index: i,
            dataBase64: this._uint8ToBase64(chunks[i]),
          });
        }

        await docRef.set({
          id,
          name,
          timestamp,
          size: bytes.byteLength,
          chunkCount: chunks.length,
          dataBase64: "",
          deleted: false,
          deletedAt: 0,
        });
      }

      this._emitStatus("synced", "Paquets synchronisés");
      return { ok: true };
    } catch (err) {
      console.error("Erreur pushPackage Firestore :", err);
      this._emitStatus("error", "Erreur envoi paquet");
      return { ok: false, reason: err.message };
    }
  }

  /**
   * Reconstruit l'ArrayBuffer d'un paquet depuis un document Firestore (+ ses chunks si nécessaire).
   */
  async _downloadPackageBuffer(docRef, meta) {
    if (meta.chunkCount === 1 && meta.dataBase64) {
      return this._base64ToUint8(meta.dataBase64).buffer;
    }

    const chunkSnap = await docRef.collection("chunks").get();
    const parts = [];
    chunkSnap.forEach((cDoc) => {
      const d = cDoc.data();
      if (d && typeof d.index === "number" && d.dataBase64) {
        parts[d.index] = this._base64ToUint8(d.dataBase64);
      }
    });

    const totalLen = parts.reduce((acc, p) => acc + (p ? p.byteLength : 0), 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const part of parts) {
      if (!part) continue;
      merged.set(part, offset);
      offset += part.byteLength;
    }
    return merged.buffer;
  }

  /**
   * Marque un paquet comme supprimé (tombstone) dans Firestore afin qu'il soit
   * supprimé automatiquement sur tous les autres appareils connectés.
   */
  async deletePackage(id) {
    const col = this._packagesColRef();
    if (!col) return false;

    try {
      this._emitStatus("syncing", "Suppression Cloud...");
      const docId = this._safeDocId(id);
      const docRef = col.doc(docId);
      const now = Date.now();
      this._localPackagePushTs.set(id, now);

      // Nettoie les éventuels chunks pour libérer l'espace Firestore
      try {
        const chunkSnap = await docRef.collection("chunks").get();
        for (const cDoc of chunkSnap.docs) {
          await cDoc.ref.delete();
        }
      } catch (e) {}

      await docRef.set({
        id,
        name: id,
        timestamp: now,
        size: 0,
        chunkCount: 0,
        dataBase64: "",
        deleted: true,
        deletedAt: now,
      });

      this._emitStatus("synced", "Suppression synchronisée");
      return true;
    } catch (err) {
      console.error("Erreur deletePackage Firestore :", err);
      this._emitStatus("error", "Erreur suppression");
      return false;
    }
  }

  /**
   * Synchronise toute la bibliothèque locale (IndexedDB) avec Firestore au démarrage/connexion.
   * Retourne { addedOrUpdated: string[], deletedIds: string[] }.
   */
  async syncAllPackages(libraryStore) {
    const col = this._packagesColRef();
    const summary = { addedOrUpdated: [], deletedIds: [] };
    if (!col || !libraryStore) return summary;

    try {
      this._emitStatus("syncing", "Synchro des paquets .apkg...");
      const [localPackages, cloudSnap] = await Promise.all([
        libraryStore.getAllPackages(),
        col.get(),
      ]);

      const localMap = new Map();
      localPackages.forEach((p) => {
        if (p && p.id) localMap.set(p.id, p);
      });

      const cloudMap = new Map();
      cloudSnap.forEach((doc) => {
        const d = doc.data();
        if (d && d.id) cloudMap.set(d.id, { ref: doc.ref, data: d });
      });

      const allIds = new Set([...localMap.keys(), ...cloudMap.keys()]);

      for (const id of allIds) {
        const local = localMap.get(id);
        const cloudEntry = cloudMap.get(id);
        const cloud = cloudEntry ? cloudEntry.data : null;

        if (cloud && cloud.deleted) {
          // Supprimé dans le cloud plus récemment que notre copie locale -> on supprime en local !
          if (local && (cloud.deletedAt || cloud.timestamp || 0) >= (local.timestamp || 0)) {
            await libraryStore.deletePackage(id);
            summary.deletedIds.push(id);
          } else if (local && (local.timestamp || 0) > (cloud.deletedAt || cloud.timestamp || 0)) {
            // Ré-importé localement après suppression -> on re-pousse dans le cloud
            await this.pushPackage(local.id, local.name, local.buffer, local.timestamp);
          }
          continue;
        }

        if (cloud && (!local || (cloud.timestamp || 0) > (local.timestamp || 0))) {
          const buffer = await this._downloadPackageBuffer(cloudEntry.ref, cloud);
          if (buffer && buffer.byteLength > 0) {
            await libraryStore.savePackage(cloud.id, cloud.name, buffer, cloud.timestamp);
            summary.addedOrUpdated.push(cloud.id);
          }
        } else if (local && (!cloud || (local.timestamp || 0) > (cloud.timestamp || 0))) {
          await this.pushPackage(local.id, local.name, local.buffer, local.timestamp);
        }
      }

      this._emitStatus("synced", "Synchronisé");
    } catch (err) {
      console.error("Erreur syncAllPackages :", err);
      this._emitStatus("error", "Erreur synchro paquets");
    }

    return summary;
  }

  /**
   * Écoute en temps réel les ajouts, mises à jour et suppressions de fichiers .apkg
   * effectués sur un autre appareil (PC <-> téléphone).
   */
  subscribePackages(libraryStore, onRemoteChange) {
    if (this.unsubscribePackages) {
      this.unsubscribePackages();
      this.unsubscribePackages = null;
    }
    const col = this._packagesColRef();
    if (!col) return;

    this.unsubscribePackages = col.onSnapshot(
      async (snapshot) => {
        const changes = { addedOrUpdated: [], deletedIds: [] };

        for (const change of snapshot.docChanges()) {
          if (change.type !== "added" && change.type !== "modified") continue;
          const data = change.doc.data();
          if (!data || !data.id) continue;

          const lastLocalTs = this._localPackagePushTs.get(data.id);
          if (lastLocalTs && (data.timestamp === lastLocalTs || data.deletedAt === lastLocalTs)) {
            continue;
          }

          const localPackages = await libraryStore.getAllPackages().catch(() => []);
          const local = localPackages.find((p) => p.id === data.id);

          if (data.deleted) {
            if (local && (data.deletedAt || data.timestamp || 0) >= (local.timestamp || 0)) {
              await libraryStore.deletePackage(data.id).catch(() => {});
              changes.deletedIds.push(data.id);
            }
          } else {
            if (!local || (data.timestamp || 0) > (local.timestamp || 0)) {
              try {
                const buffer = await this._downloadPackageBuffer(change.doc.ref, data);
                if (buffer && buffer.byteLength > 0) {
                  await libraryStore.savePackage(data.id, data.name, buffer, data.timestamp);
                  changes.addedOrUpdated.push(data.id);
                }
              } catch (dlErr) {
                console.warn("Erreur téléchargement paquet cloud :", dlErr);
              }
            }
          }
        }

        if (
          (changes.addedOrUpdated.length > 0 || changes.deletedIds.length > 0) &&
          typeof onRemoteChange === "function"
        ) {
          onRemoteChange(changes);
        }
        this._emitStatus("synced", "Synchronisé");
      },
      (err) => {
        console.warn("Erreur listener paquets Firestore :", err);
      }
    );
  }
}

window.CloudSyncManager = CloudSyncManager;
