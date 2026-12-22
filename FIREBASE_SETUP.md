# ☁️ Guide de configuration Firebase (Synchro PC ↔ Téléphone)

Tout le code de synchronisation (Connexion Google + Cloud Firestore temps réel) est déjà intégré dans l'application. Il ne reste plus qu'à créer votre projet Firebase gratuit (env. 3 minutes) :

## Étape 1 — Créer le projet Firebase
1. Allez sur [https://console.firebase.google.com/](https://console.firebase.google.com/) et cliquez sur **Ajouter un projet**.
2. Donnez un nom (ex. `anki-web-sync`), désactivez Google Analytics (inutile) et créez le projet.

## Étape 2 — Activer la connexion Google (Authentication)
1. Dans le menu de gauche : **Création (Build) > Authentication > Commencer**.
2. Dans l'onglet **Sign-in method**, cliquez sur **Google**, activez-le, choisissez votre e-mail et cliquez sur **Enregistrer**.
3. Dans l'onglet **Settings > Authorized domains**, ajoutez votre domaine GitHub Pages :
   - `anatole-ctrr.github.io` *(note : `localhost` est déjà autorisé par défaut)*.

## Étape 3 — Créer la base Cloud Firestore
1. Dans le menu de gauche : **Création (Build) > Firestore Database > Créer une base de données**.
2. Choisissez la région la plus proche (ex. `eur3 (europe-west)`) et démarrez en **mode production**.
3. Allez dans l'onglet **Règles (Rules)**, remplacez le contenu par celui du fichier `firestore.rules` du projet, puis cliquez sur **Publier** :
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```

## Étape 4 — Copier la configuration dans l'application
1. Cliquez sur l'engrenage **⚙️ Paramètres du projet** (en haut à gauche) > **Vos applications** > icône Web `</>`.
2. Enregistrez l'application (ex. `Anki Web`) et copiez l'objet `firebaseConfig`.
3. Collez les valeurs dans `js/firebase_config.js` puis poussez sur GitHub (`git push`).
   *(Vous pouvez aussi tester immédiatement en cliquant sur **☁️ Synchro Google** dans l'application et en collant le bloc `firebaseConfig` dans la fenêtre qui s'ouvre).*

---

### ✅ Ce qui est synchronisé automatiquement entre PC et téléphone
- Votre **série quotidienne** (🔥 streak) et votre **activité journalière**
- Toutes vos **évaluations de cartes** (`À revoir`, `Difficile`, `Correct`, `Facile`) et statistiques globales
- Vos **sessions du Mode Apprentissage (Quizlet)** en cours (cartes maîtrisées, en cours, numéro de round)
