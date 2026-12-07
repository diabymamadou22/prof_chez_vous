# Guide de Déploiement — SavoirChezVous

## 1. Déploiement rapide sur Vercel (Recommandé)
Le projet est préconfiguré pour Vercel (`vercel.json`, `api/index.ts`, build Vite dans `dist/`).

### Option A — Via GitHub + Tableau de bord Vercel
1. Poussez ce dossier sur un dépôt GitHub (ou GitLab / Bitbucket).
2. Connectez-vous sur [vercel.com](https://vercel.com), cliquez sur **Add New… > Project**, puis importez votre dépôt.
3. Vercel détecte automatiquement **Vite** (`npm run build`, dossier `dist`) et la fonction serverless `api/index.ts`.
4. Dans **Settings > Environment Variables**, ajoutez :
   - `SESSION_SECRET` : une longue chaîne aléatoire secrète
   - `ADMIN_USERNAME` : votre identifiant administrateur (optionnel, défaut `MD`)
   - `ADMIN_PASSCODE` : votre mot de passe administrateur
5. Cliquez sur **Deploy**.

### Option B — Via Vercel CLI
```bash
npm i -g vercel
vercel login
vercel --prod
```

## 2. Configuration Firebase (Règles, Auth & Persistance)
1. Ouvrez la console Firebase (`https://console.firebase.google.com/`) et sélectionnez le projet configuré dans `firebase-applet-config.json` (`gen-lang-client-0642060417`).
2. Dans **Authentication > Paramètres > Domaines autorisés**, ajoutez votre domaine Vercel (`votre-projet.vercel.app` et votre domaine personnalisé éventuel).
3. Déployez les règles Firestore et Storage si ce n’est pas déjà fait :
```bash
npm install -g firebase-tools
firebase deploy --only firestore:rules,storage
```

> **Note sur les données en mode Serverless Vercel :** Sans configuration externe, la fonction `api/index.ts` utilise le stockage temporaire `/tmp` sur Vercel (réinitialisé lors des redémarrages à froid). Pour une persistance durable en production, utilisez Firebase Firestore ou déployez `server.ts` sur un hébergeur Node avec disque persistant (`DATA_DIR`).

## 3. Hébergement Node persistant (Alternative Render / Railway / VPS)
- Définissez `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSCODE` et `DATA_DIR` (monté sur un disque persistant).
- Lancez `npm run build` puis `npm start`.
- L’accès Admin est accessible sur `/admin` (ou `Ctrl+Shift+A` / 5 clics sur le logo).
