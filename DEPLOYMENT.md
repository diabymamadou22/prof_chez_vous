# Guide de Déploiement — SavoirChezVous

## 1. Prérequis
- Node.js 20+
- Compte hébergeur Node persistant (Render, Railway, Fly.io, VPS) ou Vercel + Firebase
- Firebase CLI (pour déployer les règles Firestore/Storage) : `npm install -g firebase-tools`

## 2. Configuration Firebase (Règles, Auth & Temps réel)
1. Ouvrez la console Firebase (`https://console.firebase.google.com/`) et sélectionnez le projet configuré dans `firebase-applet-config.json` (`gen-lang-client-0642060417`).
2. Dans **Authentication > Sign-in method**, vérifiez que **Google** et **Adresse e-mail/Mot de passe** sont activés (pour les espaces Parent et Formateur sur `/connexion`).
3. Dans **Authentication > Paramètres > Domaines autorisés**, ajoutez votre domaine de production afin que la connexion Google fonctionne.
4. Déployez les règles Firestore (incluant le verrouillage du rôle après inscription) et Storage :
```bash
firebase deploy --only firestore:rules,storage
```

## 3. Lancement du serveur & Persistance Admin
Le serveur (`server.ts`) gère l’authentification Admin sécurisée et la persistance dans `DATA_DIR` (`.data` par défaut) :
- Définissez `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSCODE` et `DATA_DIR` (monté sur un disque persistant en production) dans vos variables d’environnement.
- Lancez `npm run build` puis `npm start`.
- L’accès Admin est volontairement masqué pour les visiteurs : rendez-vous sur `/admin` (ou `Ctrl+Shift+A` / 5 clics sur le logo) et utilisez **Paramètres > Données, Sauvegarde & Lancement** pour exporter une sauvegarde JSON ou supprimer les données d’exemple.
