/**
 * Contrôleur principal d'Anki Cards — Apprentissage style Quizlet.
 *
 * Algorithme :
 * - Deux réponses : "Je sais" (la carte sort du paquet) ou "Je ne sais pas" (elle reste dans le paquet).
 * - À la fin de chaque passage (tour), seules les cartes non connues reviennent, jusqu'à 100 % de maîtrise.
 * - Progression enregistrée dans IndexedDB + synchronisée en temps réel via Firebase Firestore.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const parser = new AnkiParser();
  const libraryStore = new LibraryStore();
  const learnStore = new LearnStore();
  const cloudSync = typeof CloudSyncManager !== "undefined" ? new CloudSyncManager() : null;

  // Pré-chargement silencieux de SQLite Wasm
  parser.initSql().catch((err) => console.warn("Pré-chargement SQLite Wasm :", err));

  // --- Éléments DOM ---
  const fileInput = document.getElementById("file-input");
  const dropZone = document.getElementById("drop-zone");
  const statusToast = document.getElementById("status-toast");

  // Header & Drawer
  const headerDeckTitle = document.getElementById("header-deck-title");
  const headerDeckSubtitle = document.getElementById("header-deck-subtitle");
  const globalProgressBar = document.getElementById("global-progress-bar");
  const btnOpenDrawer = document.getElementById("btn-open-drawer");
  const btnCloseDrawer = document.getElementById("btn-close-drawer");
  const mobileOverlay = document.getElementById("mobile-drawer-overlay");
  const appSidebar = document.getElementById("app-sidebar");

  // Sidebar
  const deckTreeContainer = document.getElementById("deck-tree-container");
  const sidebarTotalCards = document.getElementById("sidebar-total-cards");
  const savedPackagesList = document.getElementById("saved-packages-list");
  const btnClearLibrary = document.getElementById("btn-clear-library");
  const btnLoadVocabSidebar = document.getElementById("btn-load-vocab-sidebar");
  const btnLoadVocabHero = document.getElementById("btn-load-vocab-hero");

  // Views & Stages
  const welcomeView = document.getElementById("welcome-view");
  const studyView = document.getElementById("study-view");
  const stageCard = document.getElementById("stage-card");
  const stageRoundSummary = document.getElementById("stage-round-summary");
  const stageVictory = document.getElementById("stage-victory");
  const studyControls = document.getElementById("study-controls");

  // Counters
  const badgeRound = document.getElementById("badge-round");
  const badgeStep = document.getElementById("badge-step");
  const counterUnknown = document.getElementById("counter-unknown");
  const counterKnown = document.getElementById("counter-known");
  const counterTotal = document.getElementById("counter-total");

  // Flashcard 3D
  const flashcardScene = document.getElementById("flashcard-scene");
  const flashcardSwipeWrap = document.getElementById("flashcard-swipe-wrap");
  const flashcardInner = document.getElementById("flashcard-inner");
  const stampKnow = document.getElementById("stamp-know");
  const stampDontKnow = document.getElementById("stamp-dont-know");
  const labelFront = document.getElementById("label-front");
  const labelBack = document.getElementById("label-back");
  const cardFrontContent = document.getElementById("card-front-content");
  const cardBackContent = document.getElementById("card-back-content");

  // Study Controls
  const controlsFlipRow = document.getElementById("controls-flip-row");
  const controlsAnswerRow = document.getElementById("controls-answer-row");
  const btnFlip = document.getElementById("btn-flip");
  const btnDontKnow = document.getElementById("btn-dont-know");
  const btnKnow = document.getElementById("btn-know");
  const btnUndo = document.getElementById("btn-undo");
  const btnSwapSides = document.getElementById("btn-swap-sides");
  const swapLabel = document.getElementById("swap-label");
  const btnShuffle = document.getElementById("btn-shuffle");
  const btnDeleteCard = document.getElementById("btn-delete-card");
  const btnResetProgress = document.getElementById("btn-reset-progress");

  // Summary & Victory
  const summaryTitle = document.getElementById("summary-title");
  const summarySubtitle = document.getElementById("summary-subtitle");
  const summaryKnown = document.getElementById("summary-known");
  const summaryUnknown = document.getElementById("summary-unknown");
  const btnNextRound = document.getElementById("btn-next-round");
  const victorySubtitle = document.getElementById("victory-subtitle");
  const btnNextDeck = document.getElementById("btn-next-deck");
  const btnRestartDeck = document.getElementById("btn-restart-deck");

  // Cloud Sync UI
  const cloudAuthBtn = document.getElementById("cloud-auth-btn");
  const cloudAuthLabel = document.getElementById("cloud-auth-label");
  const cloudSyncBadge = document.getElementById("cloud-sync-badge");
  const cloudSyncDot = document.getElementById("cloud-sync-dot");
  const cloudSyncText = document.getElementById("cloud-sync-text");

  // --- État de l'application ---
  let sessionsCache = new Map(); // deckName -> { knownIds: [], unknownIds: [], deletedCardIds: [], roundNumber, totalCards, lastUpdated }
  let flatDeckList = []; // Liste ordonnée des paquets/sous-paquets pour "Paquet suivant"
  let activePackageId = null; // ID du fichier .apkg actuellement ouvert
  let activeDeckName = null;
  let activeDeckCards = []; // Array de cartes Anki du paquet actif
  let activeDeckCardMap = new Map(); // String(card.id) -> card
  let expandedNodes = new Set();

  // État Quizlet du paquet actif
  let knownIds = new Set();
  let unknownIds = new Set();
  let deletedCardIds = new Set();
  let roundQueue = []; // Array de String(card.id) à voir dans le tour en cours
  let roundIndex = 0;
  let roundNumber = 1;
  let isFlipped = false;
  let swapSides = false;
  let undoStack = [];
  let isAnimatingAnswer = false;
  let toastTimer = null;

  // =========================================================================
  // 1. UTILITAIRES & DRAWER MOBILE
  // =========================================================================

  function showStatus(message, isError = false) {
    if (!statusToast) return;
    if (toastTimer) clearTimeout(toastTimer);

    statusToast.textContent = message;
    statusToast.className = `fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-xl shadow-2xl text-xs sm:text-sm font-semibold z-50 transition-all duration-200 max-w-[90vw] text-center pointer-events-none ${
      isError ? "bg-red-600 text-white" : "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
    }`;
    statusToast.classList.remove("hidden", "opacity-0");

    toastTimer = setTimeout(() => {
      statusToast.classList.add("opacity-0");
      setTimeout(() => statusToast.classList.add("hidden"), 220);
    }, 2800);
  }

  function openDrawer() {
    appSidebar.classList.remove("-translate-x-full");
    mobileOverlay.classList.remove("hidden");
  }

  function closeDrawer() {
    appSidebar.classList.add("-translate-x-full");
    mobileOverlay.classList.add("hidden");
  }

  btnOpenDrawer?.addEventListener("click", openDrawer);
  btnCloseDrawer?.addEventListener("click", closeDrawer);
  mobileOverlay?.addEventListener("click", closeDrawer);

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function shortDeckLabel(fullName) {
    if (!fullName) return "Anki Cards";
    const parts = fullName.split("::");
    return parts[parts.length - 1];
  }

  // =========================================================================
  // 2. GESTION DES SESSIONS (INDEXEDDB + FIREBASE CLOUD SYNC)
  // =========================================================================

  async function loadAllLocalSessions() {
    try {
      const list = await learnStore.getAllSessions();
      sessionsCache.clear();
      list.forEach((s) => {
        if (s && s.deckName) {
          sessionsCache.set(s.deckName, normalizeSession(s));
        }
      });
    } catch (e) {
      console.warn("Impossible de charger les sessions locales :", e);
    }
  }

  function normalizeSession(raw) {
    // Supporte aussi l'ancien format cardStages si des sessions existaient déjà
    let kIds = Array.isArray(raw.knownIds) ? raw.knownIds.map(String) : [];
    let uIds = Array.isArray(raw.unknownIds) ? raw.unknownIds.map(String) : [];
    let dIds = Array.isArray(raw.deletedCardIds) ? raw.deletedCardIds.map(String) : [];

    if (kIds.length === 0 && uIds.length === 0 && raw.cardStages && typeof raw.cardStages === "object") {
      Object.entries(raw.cardStages).forEach(([id, st]) => {
        if (st && st.stage === "mastered") kIds.push(String(id));
        else if (st && st.stage === "learning") uIds.push(String(id));
      });
    }

    const delSet = new Set(dIds);
    const cleanKnown = Array.from(new Set(kIds.filter((id) => !delSet.has(id))));
    const knownSet = new Set(cleanKnown);
    const cleanUnknown = Array.from(new Set(uIds.filter((id) => !delSet.has(id) && !knownSet.has(id))));

    return {
      deckName: raw.deckName,
      knownIds: cleanKnown,
      unknownIds: cleanUnknown,
      deletedCardIds: Array.from(delSet),
      roundNumber: raw.roundNumber || 1,
      totalCards: raw.totalCards || 0,
      lastUpdated: raw.lastUpdated || Date.now(),
    };
  }

  async function saveActiveSession() {
    if (!activeDeckName) return;
    const activeTotal = activeDeckCards.filter((c) => !deletedCardIds.has(String(c.id))).length;
    const sessionData = {
      deckName: activeDeckName,
      knownIds: Array.from(knownIds),
      unknownIds: Array.from(unknownIds),
      deletedCardIds: Array.from(deletedCardIds),
      roundNumber,
      totalCards: activeTotal,
      lastUpdated: Date.now(),
    };

    sessionsCache.set(activeDeckName, sessionData);

    try {
      await learnStore.saveSession(activeDeckName, sessionData);
    } catch (e) {
      console.warn("Erreur sauvegarde IndexedDB :", e);
    }

    if (cloudSync && cloudSync.user) {
      cloudSync.pushSession(activeDeckName, sessionData);
    }

    refreshSidebarTree();
  }

  function applyRemoteSessions(updatedList) {
    let activeUpdated = false;
    updatedList.forEach((raw) => {
      const norm = normalizeSession(raw);
      sessionsCache.set(norm.deckName, norm);
      if (norm.deckName === activeDeckName) {
        activeUpdated = true;
      }
    });

    refreshSidebarTree();

    if (activeUpdated && activeDeckName) {
      const latest = sessionsCache.get(activeDeckName);
      if (latest) {
        restoreSessionStateForActiveDeck(latest);
        showStatus("Progression synchronisée depuis un autre appareil ☁️");
      }
    }
  }

  function initCloudSyncUI() {
    if (!cloudSync || !cloudAuthBtn) return;

    const updateSyncBadge = (state, msg) => {
      if (!cloudSyncBadge || !cloudSyncDot || !cloudSyncText) return;
      cloudSyncDot.className = "w-2 h-2 rounded-full";
      if (state === "synced") {
        cloudSyncDot.classList.add("bg-emerald-500");
        cloudSyncText.textContent = "Synchronisé";
      } else if (state === "syncing") {
        cloudSyncDot.classList.add("bg-amber-500", "animate-pulse");
        cloudSyncText.textContent = "Synchro...";
      } else if (state === "error") {
        cloudSyncDot.classList.add("bg-red-500");
        cloudSyncText.textContent = "Erreur";
      } else {
        cloudSyncDot.classList.add("bg-slate-400");
        cloudSyncText.textContent = "Local";
      }
      if (msg) cloudSyncBadge.title = msg;
    };

    cloudSync.onStatusChange(updateSyncBadge);

    cloudSync.onAuthChange(async (user) => {
      if (user) {
        const shortName = user.displayName ? user.displayName.split(" ")[0] : "Connecté";
        if (cloudAuthLabel) cloudAuthLabel.textContent = shortName;
        cloudAuthBtn.classList.remove("bg-blue-50", "text-blue-700", "border-blue-200");
        cloudAuthBtn.classList.add(
          "bg-emerald-50",
          "dark:bg-emerald-900/30",
          "text-emerald-700",
          "dark:text-emerald-300",
          "border-emerald-200",
          "dark:border-emerald-800"
        );

        const syncedMap = await cloudSync.syncAllSessions(learnStore);
        syncedMap.forEach((s, name) => sessionsCache.set(name, normalizeSession(s)));

        // Synchronise également tous les fichiers .apkg (ajouts, mises à jour et suppressions)
        const pkgSummary = await cloudSync.syncAllPackages(libraryStore);
        await handleSyncedPackagesChange(pkgSummary, false);

        refreshSidebarTree();

        if (activeDeckName && sessionsCache.has(activeDeckName)) {
          restoreSessionStateForActiveDeck(sessionsCache.get(activeDeckName));
        }

        cloudSync.subscribeSessions(learnStore, applyRemoteSessions);
        cloudSync.subscribePackages(libraryStore, (changes) => {
          handleSyncedPackagesChange(changes, true);
        });
      } else {
        if (cloudAuthLabel) cloudAuthLabel.textContent = "Google";
        cloudAuthBtn.classList.remove(
          "bg-emerald-50",
          "dark:bg-emerald-900/30",
          "text-emerald-700",
          "dark:text-emerald-300",
          "border-emerald-200",
          "dark:border-emerald-800"
        );
        cloudAuthBtn.classList.add("bg-blue-50", "text-blue-700", "border-blue-200");
      }
    });

    cloudAuthBtn.addEventListener("click", async () => {
      if (cloudSync.user) {
        if (confirm("Se déconnecter de la synchronisation Google ? (Ta progression locale reste sauvegardée)")) {
          await cloudSync.signOut();
          showStatus("Déconnecté du Cloud.");
        }
        return;
      }

      if (!cloudSync.isConfigured()) {
        showStatus("Firebase n'est pas configuré dans js/firebase_config.js", true);
        return;
      }

      try {
        await cloudSync.signInWithGoogle();
        showStatus("Connecté ! Synchronisation activée ☁️");
      } catch (err) {
        showStatus(`Connexion impossible : ${err.message}`, true);
      }
    });

    cloudSync.init();
  }

  // =========================================================================
  // 3. CHARGEMENT DES FICHIERS .APKG & BIBLIOTHÈQUE
  // =========================================================================

  async function handleSyncedPackagesChange(changes, notify = false) {
    if (!changes) return;
    const { addedOrUpdated = [], deletedIds = [] } = changes;
    if (addedOrUpdated.length === 0 && deletedIds.length === 0) return;

    await renderLibraryList();
    const allPkgs = await libraryStore.getAllPackages();

    // Si le paquet actuellement ouvert a été supprimé sur un autre appareil
    if (activePackageId && deletedIds.includes(activePackageId)) {
      activePackageId = null;
      activeDeckName = null;
      if (allPkgs.length > 0) {
        const nextPkg = allPkgs.sort((a, b) => b.timestamp - a.timestamp)[0];
        await loadApkgBuffer(nextPkg.buffer, nextPkg.name, null, nextPkg.id);
      } else {
        parser.reset();
        deckTreeContainer.innerHTML = `<p class="text-xs text-slate-400 italic px-2 py-3">Aucun paquet chargé.</p>`;
        sidebarTotalCards.textContent = "0";
        headerDeckTitle.textContent = "Anki Cards";
        headerDeckSubtitle.textContent = "Sélectionnez un paquet";
        globalProgressBar.style.width = "0%";
        studyView.classList.add("hidden");
        welcomeView.classList.remove("hidden");
      }
      if (notify) showStatus("Un paquet supprimé sur un autre appareil a été retiré ☁️");
      return;
    }

    // Si aucun paquet n'est ouvert ou si le paquet actif a été mis à jour depuis un autre appareil
    if (addedOrUpdated.length > 0) {
      if (!activePackageId) {
        const latest = allPkgs.sort((a, b) => b.timestamp - a.timestamp)[0];
        if (latest) {
          await loadApkgBuffer(latest.buffer, latest.name, null, latest.id);
          if (notify) showStatus(`Nouveau paquet "${latest.name}" synchronisé ☁️`);
        }
      } else if (addedOrUpdated.includes(activePackageId)) {
        const updatedPkg = allPkgs.find((p) => p.id === activePackageId);
        if (updatedPkg) {
          const prevDeck = activeDeckName;
          await loadApkgBuffer(updatedPkg.buffer, updatedPkg.name, null, updatedPkg.id, prevDeck);
          if (notify) showStatus(`Paquet "${updatedPkg.name}" mis à jour depuis le Cloud ☁️`);
        }
      } else if (notify) {
        showStatus("Nouveau paquet disponible dans ta bibliothèque ☁️");
      }
    }
  }

  async function loadApkgBuffer(arrayBuffer, displayName, saveId = null, existingId = null, preferredDeckName = null) {
    try {
      showStatus(`Chargement de "${displayName}"...`);
      const nowTs = Date.now();
      if (saveId) {
        activePackageId = saveId;
        await libraryStore.savePackage(saveId, displayName, arrayBuffer, nowTs);
        await renderLibraryList();

        // Envoie automatiquement le fichier .apkg dans Firestore si l'utilisateur est connecté
        if (cloudSync && cloudSync.user) {
          cloudSync.pushPackage(saveId, displayName, arrayBuffer, nowTs).then((res) => {
            if (res && !res.ok && res.reason === "too_large") {
              showStatus(`Paquet trop volumineux (> ${res.maxMb} Mo) pour la synchro Cloud.`, true);
            }
          });
        }
      } else if (existingId) {
        activePackageId = existingId;
      }

      const result = await parser.loadApkg(arrayBuffer);
      const decks = result.decks;
      sidebarTotalCards.textContent = `${result.totalCards} cartes`;

      // Prépare l'arborescence et ouvre le premier paquet/sous-paquet avec des cartes
      const tree = buildDeckTree(decks);
      flatDeckList = collectOrderedDeckNodes(tree);

      // Déplie automatiquement les nœuds racines
      tree.forEach((root) => expandedNodes.add(root.fullName));
      refreshSidebarTree();

      // Restaure le sous-paquet précédent si possible, sinon le premier sous-paquet avec cartes
      const preferredNode = preferredDeckName
        ? flatDeckList.find((n) => n.fullName === preferredDeckName && n.allCards.length > 0)
        : null;
      const firstSubdeck =
        preferredNode ||
        flatDeckList.find((n) => n.children.length === 0 && n.allCards.length > 0) ||
        flatDeckList[0];
      if (firstSubdeck) {
        selectDeckNode(firstSubdeck);
      }

      welcomeView.classList.add("hidden");
      studyView.classList.remove("hidden");
      showStatus(`${result.totalCards} cartes prêtes !`);
    } catch (err) {
      console.error(err);
      showStatus(`Erreur : ${err.message}`, true);
    }
  }

  async function loadVocabBuiltIn() {
    try {
      closeDrawer();
      showStatus("Téléchargement du paquet Vocabulaire Anglais...");
      const response = await fetch("Vocabulaire_Anglais.apkg");
      if (!response.ok) throw new Error("Fichier Vocabulaire_Anglais.apkg introuvable.");
      const buffer = await (await response.blob()).arrayBuffer();
      await loadApkgBuffer(buffer, "Vocabulaire Anglais", "Vocabulaire_Anglais.apkg");
    } catch (err) {
      showStatus(`Impossible de charger le paquet : ${err.message}`, true);
    }
  }

  async function handleFileUpload(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".apkg")) {
      showStatus("Veuillez sélectionner un fichier .apkg valide.", true);
      return;
    }
    closeDrawer();
    const buffer = await file.arrayBuffer();
    await loadApkgBuffer(buffer, file.name.replace(/\.apkg$/i, ""), file.name);
  }

  btnLoadVocabSidebar?.addEventListener("click", loadVocabBuiltIn);
  btnLoadVocabHero?.addEventListener("click", loadVocabBuiltIn);

  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) handleFileUpload(file);
    fileInput.value = "";
  });

  // Drag & Drop global sur la zone principale
  dropZone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("ring-2", "ring-blue-500", "ring-inset");
  });
  dropZone?.addEventListener("dragleave", () => {
    dropZone.classList.remove("ring-2", "ring-blue-500", "ring-inset");
  });
  dropZone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("ring-2", "ring-blue-500", "ring-inset");
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  });

  async function renderLibraryList() {
    const packages = await libraryStore.getAllPackages();
    savedPackagesList.innerHTML = "";

    if (!packages || packages.length === 0) {
      savedPackagesList.innerHTML = `<p class="text-xs text-slate-400 italic px-2">Aucun fichier enregistré.</p>`;
      btnClearLibrary?.classList.add("hidden");
      return;
    }

    btnClearLibrary?.classList.remove("hidden");
    packages.sort((a, b) => b.timestamp - a.timestamp);

    packages.forEach((pkg) => {
      const row = document.createElement("div");
      row.className = "flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 transition-colors";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "flex-1 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 truncate cursor-pointer";
      openBtn.textContent = `📦 ${pkg.name}`;
      openBtn.onclick = () => {
        closeDrawer();
        loadApkgBuffer(pkg.buffer, pkg.name, null, pkg.id);
      };

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "text-slate-400 hover:text-red-500 text-xs px-1 cursor-pointer";
      delBtn.title = "Supprimer sur tous vos appareils";
      delBtn.textContent = "✕";
      delBtn.onclick = async (e) => {
        e.stopPropagation();
        if (!confirm(`Supprimer le paquet "${pkg.name}"${cloudSync && cloudSync.user ? " sur tous vos appareils" : ""} ?`)) {
          return;
        }
        await libraryStore.deletePackage(pkg.id);
        if (cloudSync && cloudSync.user) {
          await cloudSync.deletePackage(pkg.id);
        }
        await renderLibraryList();

        if (activePackageId === pkg.id) {
          activePackageId = null;
          activeDeckName = null;
          const remaining = await libraryStore.getAllPackages();
          if (remaining.length > 0) {
            const nextPkg = remaining.sort((a, b) => b.timestamp - a.timestamp)[0];
            await loadApkgBuffer(nextPkg.buffer, nextPkg.name, null, nextPkg.id);
          } else {
            parser.reset();
            deckTreeContainer.innerHTML = `<p class="text-xs text-slate-400 italic px-2 py-3">Aucun paquet chargé.</p>`;
            sidebarTotalCards.textContent = "0";
            headerDeckTitle.textContent = "Anki Cards";
            headerDeckSubtitle.textContent = "Sélectionnez un paquet";
            globalProgressBar.style.width = "0%";
            studyView.classList.add("hidden");
            welcomeView.classList.remove("hidden");
          }
        }
        showStatus(`"${pkg.name}" supprimé${cloudSync && cloudSync.user ? " (synchronisé ☁️)" : ""}.`);
      };

      row.appendChild(openBtn);
      row.appendChild(delBtn);
      savedPackagesList.appendChild(row);
    });
  }

  btnClearLibrary?.addEventListener("click", async () => {
    if (confirm("Vider toute la bibliothèque de fichiers .apkg (et supprimer du Cloud si connecté) ?")) {
      const existing = await libraryStore.getAllPackages();
      await libraryStore.clearAll();
      if (cloudSync && cloudSync.user) {
        for (const pkg of existing) {
          await cloudSync.deletePackage(pkg.id);
        }
      }
      activePackageId = null;
      activeDeckName = null;
      parser.reset();
      deckTreeContainer.innerHTML = `<p class="text-xs text-slate-400 italic px-2 py-3">Aucun paquet chargé.</p>`;
      sidebarTotalCards.textContent = "0";
      headerDeckTitle.textContent = "Anki Cards";
      headerDeckSubtitle.textContent = "Sélectionnez un paquet";
      globalProgressBar.style.width = "0%";
      studyView.classList.add("hidden");
      welcomeView.classList.remove("hidden");
      await renderLibraryList();
      showStatus("Bibliothèque vidée.");
    }
  });

  // =========================================================================
  // 4. ARBORESCENCE DES PAQUETS & PROGRESSION PAR SOUS-PAQUET
  // =========================================================================

  function buildDeckTree(decks) {
    const activeDecks = decks.filter((d) => d.cards.length > 0 || d.name !== "Default");
    const list = activeDecks.length > 0 ? activeDecks : decks;
    const map = new Map();

    list.forEach((deck) => {
      const parts = deck.name.split("::");
      let acc = "";
      parts.forEach((part, idx) => {
        acc = idx === 0 ? part : `${acc}::${part}`;
        if (!map.has(acc)) {
          map.set(acc, {
            name: part,
            fullName: acc,
            directCards: [],
            allCards: [],
            children: [],
          });
        }
        if (idx === parts.length - 1) {
          map.get(acc).directCards.push(...deck.cards);
        }
      });
    });

    const roots = [];
    map.forEach((node, fullName) => {
      const lastSep = fullName.lastIndexOf("::");
      if (lastSep === -1) {
        roots.push(node);
      } else {
        const parent = map.get(fullName.substring(0, lastSep));
        if (parent) parent.children.push(node);
        else roots.push(node);
      }
    });

    function aggregate(node) {
      let cards = [...node.directCards];
      node.children.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
      node.children.forEach((child) => {
        cards.push(...aggregate(child));
      });
      node.allCards = cards;
      return cards;
    }

    roots.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    roots.forEach(aggregate);
    return roots;
  }

  function collectOrderedDeckNodes(roots) {
    const out = [];
    function walk(node) {
      out.push(node);
      node.children.forEach(walk);
    }
    roots.forEach(walk);
    return out;
  }

  function getDeckMasteryCounts(node) {
    if (node.allCards.length === 0) return { known: 0, total: 0, pct: 0 };

    // Agrège les cartes connues et supprimées du nœud et de ses sous-paquets
    const knownSet = new Set();
    const deletedSet = new Set();
    const collectFromSession = (fullName) => {
      const s = sessionsCache.get(fullName);
      if (!s) return;
      (s.knownIds || []).forEach((id) => knownSet.add(String(id)));
      (s.deletedCardIds || []).forEach((id) => deletedSet.add(String(id)));
    };

    collectFromSession(node.fullName);
    if (node.children.length > 0) {
      const walkChildren = (n) => {
        collectFromSession(n.fullName);
        n.children.forEach(walkChildren);
      };
      node.children.forEach(walkChildren);
    }

    let total = 0;
    let known = 0;
    node.allCards.forEach((c) => {
      const cid = String(c.id);
      if (deletedSet.has(cid)) return;
      total++;
      if (knownSet.has(cid)) known++;
    });

    if (total === 0) return { known: 0, total: 0, pct: 100 };
    return { known, total, pct: Math.round((known / total) * 100) };
  }

  function refreshSidebarTree() {
    if (!parser.decks || parser.decks.size === 0) return;
    const roots = buildDeckTree(Array.from(parser.decks.values()));
    flatDeckList = collectOrderedDeckNodes(roots);
    deckTreeContainer.innerHTML = "";

    function renderNode(node, depth = 0) {
      const hasChildren = node.children.length > 0;
      const isExpanded = expandedNodes.has(node.fullName);
      const isSelected = activeDeckName === node.fullName;
      const { known, total, pct } = getDeckMasteryCounts(node);

      const wrapper = document.createElement("div");

      const item = document.createElement("div");
      item.style.paddingLeft = `${depth * 12 + 8}px`;
      item.className = `group flex items-center gap-2 pr-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
        isSelected
          ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-800"
          : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200"
      }`;

      if (hasChildren) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "w-5 h-5 shrink-0 flex items-center justify-center rounded-md text-[11px] font-bold bg-slate-200/70 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 cursor-pointer";
        toggle.textContent = isExpanded ? "−" : "+";
        toggle.onclick = (e) => {
          e.stopPropagation();
          if (expandedNodes.has(node.fullName)) expandedNodes.delete(node.fullName);
          else expandedNodes.add(node.fullName);
          refreshSidebarTree();
        };
        item.appendChild(toggle);
      } else {
        const dot = document.createElement("span");
        dot.className = `w-2 h-2 shrink-0 rounded-full ml-1.5 ${
          pct === 100 ? "bg-emerald-500" : known > 0 ? "bg-blue-500" : "bg-slate-300 dark:bg-slate-600"
        }`;
        item.appendChild(dot);
      }

      const textCol = document.createElement("div");
      textCol.className = "flex-1 min-w-0";

      const titleRow = document.createElement("div");
      titleRow.className = "flex items-center justify-between gap-2";

      const nameEl = document.createElement("span");
      nameEl.className = `text-xs truncate ${hasChildren ? "font-bold" : "font-semibold"}`;
      nameEl.textContent = node.name;
      nameEl.title = node.name;

      const countEl = document.createElement("span");
      countEl.className = `text-[10px] font-mono shrink-0 ${
        pct === 100 ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-slate-400"
      }`;
      countEl.textContent = pct === 100 ? "✓ 100%" : `${known}/${total}`;

      titleRow.appendChild(nameEl);
      titleRow.appendChild(countEl);
      textCol.appendChild(titleRow);

      // Mini barre de progression
      if (total > 0) {
        const barBg = document.createElement("div");
        barBg.className = "w-full h-1 rounded-full bg-slate-200 dark:bg-slate-700/80 mt-1 overflow-hidden";
        const barFill = document.createElement("div");
        barFill.className = `h-full rounded-full transition-all duration-300 ${
          pct === 100 ? "bg-emerald-500" : "bg-blue-500"
        }`;
        barFill.style.width = `${pct}%`;
        barBg.appendChild(barFill);
        textCol.appendChild(barBg);
      }

      item.appendChild(textCol);
      item.onclick = () => {
        selectDeckNode(node);
        closeDrawer();
      };

      wrapper.appendChild(item);

      if (hasChildren && isExpanded) {
        const childrenBox = document.createElement("div");
        childrenBox.className = "mt-0.5 space-y-0.5";
        node.children.forEach((child) => childrenBox.appendChild(renderNode(child, depth + 1)));
        wrapper.appendChild(childrenBox);
      }

      return wrapper;
    }

    roots.forEach((root) => deckTreeContainer.appendChild(renderNode(root, 0)));
  }

  // =========================================================================
  // 5. ALGORITHME QUIZLET : JE SAIS / JE NE SAIS PAS
  // =========================================================================

  function selectDeckNode(node) {
    activeDeckName = node.fullName;
    activeDeckCards = [...node.allCards];
    activeDeckCardMap.clear();
    activeDeckCards.forEach((c) => activeDeckCardMap.set(String(c.id), c));

    headerDeckTitle.textContent = shortDeckLabel(activeDeckName);
    headerDeckSubtitle.textContent = `${activeDeckCards.length} carte(s)`;

    const saved = sessionsCache.get(activeDeckName);
    restoreSessionStateForActiveDeck(saved || null);
    refreshSidebarTree();
  }

  function getActiveVisibleCards() {
    return activeDeckCards.filter((c) => !deletedCardIds.has(String(c.id)));
  }

  function restoreSessionStateForActiveDeck(savedSession) {
    knownIds = new Set();
    unknownIds = new Set();
    deletedCardIds = new Set();
    undoStack = [];
    roundNumber = 1;

    if (savedSession) {
      const validIds = new Set(activeDeckCards.map((c) => String(c.id)));
      (savedSession.deletedCardIds || []).forEach((id) => {
        if (validIds.has(String(id))) deletedCardIds.add(String(id));
      });
      (savedSession.knownIds || []).forEach((id) => {
        if (validIds.has(String(id)) && !deletedCardIds.has(String(id))) {
          knownIds.add(String(id));
        }
      });
      (savedSession.unknownIds || []).forEach((id) => {
        if (validIds.has(String(id)) && !deletedCardIds.has(String(id)) && !knownIds.has(String(id))) {
          unknownIds.add(String(id));
        }
      });
      roundNumber = savedSession.roundNumber || 1;
    }

    const visibleCards = getActiveVisibleCards();
    const remainingIds = visibleCards
      .map((c) => String(c.id))
      .filter((id) => !knownIds.has(id));

    roundQueue = remainingIds;
    roundIndex = 0;

    if (visibleCards.length === 0) {
      showVictoryStage();
      updateProgressUI();
      return;
    }

    if (roundQueue.length === 0) {
      showVictoryStage();
    } else {
      showCardStage();
      renderCurrentCard();
    }
    updateProgressUI();
  }

  function showCardStage() {
    stageCard.classList.remove("hidden");
    studyControls.classList.remove("hidden");
    stageRoundSummary.classList.add("hidden");
    stageVictory.classList.add("hidden");
  }

  function showRoundSummaryStage() {
    stageCard.classList.add("hidden");
    studyControls.classList.add("hidden");
    stageVictory.classList.add("hidden");
    stageRoundSummary.classList.remove("hidden");

    const remainingCount = getActiveVisibleCards().length - knownIds.size;
    summaryTitle.textContent = `Fin du tour ${roundNumber}`;
    summarySubtitle.textContent =
      remainingCount === 1
        ? "Il ne reste plus qu'une seule carte à maîtriser !"
        : `Les ${remainingCount} cartes non connues restent dans le paquet pour le prochain tour.`;
    summaryKnown.textContent = String(knownIds.size);
    summaryUnknown.textContent = String(remainingCount);
    btnNextRound.textContent = `Réviser les ${remainingCount} carte${remainingCount > 1 ? "s" : ""} à revoir →`;
  }

  function showVictoryStage() {
    stageCard.classList.add("hidden");
    studyControls.classList.add("hidden");
    stageRoundSummary.classList.add("hidden");
    stageVictory.classList.remove("hidden");

    const visibleCount = getActiveVisibleCards().length;
    victorySubtitle.textContent =
      visibleCount === 0
        ? "Toutes les cartes de ce paquet ont été supprimées."
        : `${visibleCount} sur ${visibleCount} cartes connues en ${roundNumber} tour${roundNumber > 1 ? "s" : ""} !`;

    // Cherche le sous-paquet suivant s'il existe
    const leafDecks = flatDeckList.filter((n) => n.children.length === 0 && n.allCards.length > 0);
    const curIdx = leafDecks.findIndex((n) => n.fullName === activeDeckName);
    const nextDeck = curIdx >= 0 && curIdx + 1 < leafDecks.length ? leafDecks[curIdx + 1] : null;

    if (nextDeck) {
      btnNextDeck.classList.remove("hidden");
      btnNextDeck.textContent = `Suivant : ${nextDeck.name} →`;
      btnNextDeck.onclick = () => selectDeckNode(nextDeck);
    } else {
      btnNextDeck.classList.add("hidden");
    }
  }

  function updateProgressUI() {
    const total = getActiveVisibleCards().length;
    const known = knownIds.size;
    const unknown = unknownIds.size;
    const pct = total > 0 ? Math.round((known / total) * 100) : 100;

    globalProgressBar.style.width = `${pct}%`;
    badgeRound.textContent = `Tour ${roundNumber}`;
    badgeStep.textContent = roundQueue.length > 0 ? `${Math.min(roundIndex + 1, roundQueue.length)} / ${roundQueue.length}` : `${total} / ${total}`;
    counterKnown.textContent = String(known);
    counterTotal.textContent = String(total);
    counterUnknown.textContent = String(unknown);
    headerDeckSubtitle.textContent = `${known}/${total} connues (${pct}%)`;

    btnUndo.disabled = undoStack.length === 0;
  }

  function renderCurrentCard() {
    if (roundIndex >= roundQueue.length) {
      const remainingIds = getActiveVisibleCards()
        .map((c) => String(c.id))
        .filter((id) => !knownIds.has(id));

      if (remainingIds.length === 0) {
        showVictoryStage();
      } else {
        showRoundSummaryStage();
      }
      updateProgressUI();
      return;
    }

    const cardId = roundQueue[roundIndex];
    const card = activeDeckCardMap.get(cardId);
    if (!card) return;

    const rendered = parser.renderCard(card);
    const frontHtml = swapSides ? rendered.back : rendered.front;
    const backHtml = swapSides ? rendered.front : rendered.back;

    labelFront.textContent = swapSides ? "Réponse (inversé)" : "Question";
    labelBack.textContent = swapSides ? "Question (inversé)" : "Réponse";

    // Remise à zéro instantanée du flip & swipe
    isFlipped = false;
    flashcardScene.classList.remove("is-flipped");
    flashcardSwipeWrap.classList.remove("exit-left", "exit-right", "is-dragging");
    flashcardSwipeWrap.style.transform = "";
    stampKnow.style.opacity = "0";
    stampDontKnow.style.opacity = "0";

    controlsFlipRow.classList.remove("hidden");
    controlsAnswerRow.classList.add("hidden");

    cardFrontContent.innerHTML = frontHtml;
    cardBackContent.innerHTML = backHtml;

    updateProgressUI();

    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise([cardFrontContent, cardBackContent]).catch(() => {});
    }
  }

  function flipCard() {
    if (stageCard.classList.contains("hidden") || isAnimatingAnswer) return;
    isFlipped = !isFlipped;
    flashcardScene.classList.toggle("is-flipped", isFlipped);

    if (isFlipped) {
      controlsFlipRow.classList.add("hidden");
      controlsAnswerRow.classList.remove("hidden");
    } else {
      controlsFlipRow.classList.remove("hidden");
      controlsAnswerRow.classList.add("hidden");
    }
  }

  function answerCard(knewIt, viaSwipe = false) {
    if (stageCard.classList.contains("hidden") || roundIndex >= roundQueue.length || isAnimatingAnswer) return;

    isAnimatingAnswer = true;
    const cardId = roundQueue[roundIndex];

    // Empile pour l'annulation (Undo)
    undoStack.push({
      cardId,
      prevKnown: knownIds.has(cardId),
      prevUnknown: unknownIds.has(cardId),
      prevIndex: roundIndex,
    });

    if (knewIt) {
      knownIds.add(cardId);
      unknownIds.delete(cardId);
    } else {
      unknownIds.add(cardId);
      knownIds.delete(cardId);
    }

    // Animation de sortie fluide
    flashcardSwipeWrap.classList.remove("is-dragging");
    flashcardSwipeWrap.classList.add(knewIt ? "exit-right" : "exit-left");
    if (!viaSwipe) {
      (knewIt ? stampKnow : stampDontKnow).style.opacity = "1";
    }

    saveActiveSession();

    setTimeout(() => {
      roundIndex += 1;
      isAnimatingAnswer = false;
      renderCurrentCard();
    }, 200);
  }

  function undoLastAnswer() {
    if (undoStack.length === 0 || isAnimatingAnswer) return;
    const last = undoStack.pop();

    if (last.prevKnown) knownIds.add(last.cardId);
    else knownIds.delete(last.cardId);

    if (last.prevUnknown) unknownIds.add(last.cardId);
    else unknownIds.delete(last.cardId);

    roundIndex = last.prevIndex;
    showCardStage();
    renderCurrentCard();
    saveActiveSession();
    showStatus("Dernière réponse annulée.");
  }

  function startNextRound() {
    const remainingIds = getActiveVisibleCards()
      .map((c) => String(c.id))
      .filter((id) => !knownIds.has(id));

    if (remainingIds.length === 0) {
      showVictoryStage();
      return;
    }

    roundNumber += 1;
    roundQueue = shuffleArray(remainingIds);
    roundIndex = 0;
    undoStack = [];

    showCardStage();
    renderCurrentCard();
    saveActiveSession();
  }

  async function deleteCurrentCard() {
    if (stageCard.classList.contains("hidden") || roundIndex >= roundQueue.length || isAnimatingAnswer) return;
    if (!confirm(`Supprimer cette carte${cloudSync && cloudSync.user ? " sur tous vos appareils" : ""} ?`)) return;

    const cardId = roundQueue[roundIndex];
    deletedCardIds.add(cardId);
    knownIds.delete(cardId);
    unknownIds.delete(cardId);
    roundQueue.splice(roundIndex, 1);

    await saveActiveSession();
    renderCurrentCard();
    showStatus(`Carte supprimée${cloudSync && cloudSync.user ? " (synchronisé ☁️)" : ""}.`);
  }

  async function restartActiveDeck() {
    if (!activeDeckName) return;
    knownIds.clear();
    unknownIds.clear();
    if (deletedCardIds.size > 0 && confirm(`Restaurer aussi les ${deletedCardIds.size} carte(s) supprimée(s) de ce paquet ?`)) {
      deletedCardIds.clear();
    }
    roundNumber = 1;
    undoStack = [];
    roundQueue = getActiveVisibleCards().map((c) => String(c.id));
    roundIndex = 0;

    if (roundQueue.length === 0) {
      showVictoryStage();
    } else {
      showCardStage();
      renderCurrentCard();
    }
    await saveActiveSession();
    showStatus("Paquet réinitialisé !");
  }

  // --- Boutons & Interactions ---
  btnFlip?.addEventListener("click", flipCard);
  btnKnow?.addEventListener("click", () => answerCard(true));
  btnDontKnow?.addEventListener("click", () => answerCard(false));
  btnUndo?.addEventListener("click", undoLastAnswer);
  btnNextRound?.addEventListener("click", startNextRound);
  btnRestartDeck?.addEventListener("click", restartActiveDeck);
  btnDeleteCard?.addEventListener("click", deleteCurrentCard);

  btnSwapSides?.addEventListener("click", () => {
    swapSides = !swapSides;
    swapLabel.textContent = swapSides ? "Inversé ✓" : "Inverser";
    btnSwapSides.classList.toggle("text-blue-600", swapSides);
    btnSwapSides.classList.toggle("dark:text-blue-400", swapSides);
    if (!stageCard.classList.contains("hidden")) {
      renderCurrentCard();
    }
  });

  btnShuffle?.addEventListener("click", () => {
    if (roundIndex >= roundQueue.length) return;
    const donePart = roundQueue.slice(0, roundIndex);
    const todoPart = shuffleArray(roundQueue.slice(roundIndex));
    roundQueue = [...donePart, ...todoPart];
    renderCurrentCard();
    showStatus("Cartes restantes mélangées 🔀");
  });

  btnResetProgress?.addEventListener("click", () => {
    if (confirm("Réinitialiser toute ta progression sur ce paquet ?")) {
      restartActiveDeck();
    }
  });

  // =========================================================================
  // 6. GESTES TACTILES (TAP POUR RETOURNER + SWIPE DROITE/GAUCHE)
  // =========================================================================

  let dragStartX = 0;
  let dragStartY = 0;
  let dragDeltaX = 0;
  let isDragging = false;
  let isHorizontalDrag = false;
  let pointerActive = false;

  flashcardInner.addEventListener("pointerdown", (e) => {
    // Ne capture pas si on clique sur un bouton/audio/lien dans la carte
    if (e.target.closest("button, a, audio, video, input")) return;
    pointerActive = true;
    isDragging = false;
    isHorizontalDrag = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragDeltaX = 0;
  });

  window.addEventListener("pointermove", (e) => {
    if (!pointerActive || isAnimatingAnswer) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;

    if (!isDragging && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      isDragging = true;
      isHorizontalDrag = Math.abs(dx) > Math.abs(dy);
      if (isHorizontalDrag) {
        flashcardSwipeWrap.classList.add("is-dragging");
      }
    }

    if (isDragging && isHorizontalDrag) {
      dragDeltaX = dx;
      const rotate = Math.max(-14, Math.min(14, dx * 0.05));
      flashcardSwipeWrap.style.transform = `translateX(${dx}px) rotate(${rotate}deg)`;

      const progress = Math.min(1, Math.abs(dx) / 95);
      if (dx > 0) {
        stampKnow.style.opacity = String(progress);
        stampDontKnow.style.opacity = "0";
      } else {
        stampDontKnow.style.opacity = String(progress);
        stampKnow.style.opacity = "0";
      }
    }
  });

  function handlePointerRelease() {
    if (!pointerActive) return;
    pointerActive = false;

    if (!isDragging) {
      // Simple clic / tap -> retourne la carte
      flipCard();
      return;
    }

    if (isHorizontalDrag) {
      flashcardSwipeWrap.classList.remove("is-dragging");
      if (dragDeltaX > 85) {
        answerCard(true, true);
      } else if (dragDeltaX < -85) {
        answerCard(false, true);
      } else {
        // Retour élastique au centre
        flashcardSwipeWrap.style.transform = "";
        stampKnow.style.opacity = "0";
        stampDontKnow.style.opacity = "0";
      }
    }
  }

  window.addEventListener("pointerup", handlePointerRelease);
  window.addEventListener("pointercancel", handlePointerRelease);

  // =========================================================================
  // 7. RACCOURCIS CLAVIER (DESKTOP)
  // =========================================================================

  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (studyView.classList.contains("hidden")) return;

    if (!stageRoundSummary.classList.contains("hidden")) {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        startNextRound();
      }
      return;
    }

    if (!stageVictory.classList.contains("hidden")) {
      if (e.code === "Enter" && !btnNextDeck.classList.contains("hidden")) {
        e.preventDefault();
        btnNextDeck.click();
      }
      return;
    }

    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "ArrowDown") {
      e.preventDefault();
      flipCard();
    } else if (e.code === "ArrowLeft" || e.key === "1") {
      e.preventDefault();
      answerCard(false);
    } else if (e.code === "ArrowRight" || e.key === "2") {
      e.preventDefault();
      answerCard(true);
    } else if (e.key === "z" || e.key === "Z") {
      e.preventDefault();
      undoLastAnswer();
    }
  });

  // =========================================================================
  // 8. DÉMARRAGE INITIAL
  // =========================================================================

  await loadAllLocalSessions();
  await renderLibraryList();
  initCloudSyncUI();

  // Charge automatiquement le dernier paquet enregistré dans IndexedDB s'il existe
  try {
    const savedPackages = await libraryStore.getAllPackages();
    if (savedPackages.length > 0) {
      const latest = savedPackages.sort((a, b) => b.timestamp - a.timestamp)[0];
      await loadApkgBuffer(latest.buffer, latest.name, null, latest.id);
    }
  } catch (e) {
    console.warn("Erreur au chargement initial de la bibliothèque :", e);
  }
});
