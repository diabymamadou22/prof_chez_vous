# Spécification de Sécurité Firestore (Phase 0 TDD)

## 1. Invariants de Données (Data Invariants)
1. **Rôle non auto-attribué et immuable après inscription** : Un utilisateur créant son profil dans `/users/{userId}` ne peut s'attribuer que le rôle `'parent'` (jamais `'admin'` ou `'formateur'`), sauf s'il est administrateur authentifié et vérifié. Une fois la personne inscrite, son rôle devient strictement immuable (ni l'utilisateur ni un administrateur ne peuvent modifier `role`).
2. **Isolation PII stricte** : Les documents `/users/{userId}`, `/children/{childId}`, `/enrollments/{enrollmentId}`, `/sessions/{sessionId}` et `/notifications/{notificationId}` contiennent des données personnelles (adresse, téléphone, email) et ne sont lisibles que par le propriétaire (`parentId` / `userId`), le formateur assigné (`trainerId`) ou l'administrateur.
3. **Verrouillage d'état terminal** : Une inscription passée à `status == 'terminee'` ou `status == 'refusee'` ne peut plus être modifiée par un parent ou formateur (seul l'administrateur peut effectuer une correction).
4. **Intégrité référentielle et temporelle** : Toute création d'inscription vérifie l'existence de la formation (`/courses/{courseId}`) et de l'enfant (`/children/{childId}`), et impose `createdAt == request.time`.
5. **Vérification publique sécurisée des certificats** : `/certificates/{certId}` autorise la lecture unitaire (`get`) par ID valide pour la page `/verifier/:numero`, sans jamais autoriser `list` au public ni exposer d'adresse, téléphone ou email.
6. **Paramètres et FAQ publics sans PII et écriture admin uniquement** : `/settings/{settingId}` (`site`, `faq`) autorise la lecture publique de configurations sans données personnelles, mais toute écriture exige `isAdmin()` avec validation stricte `isValidSiteSettings()`.

## 2. Les "Dirty Dozen" Payloads (Tentatives d'Attaque Bloquées)
1. **Escalade de privilège à l'inscription** : `{ uid: "u1", role: "admin", ... }` sur `/users/u1` -> `PERMISSION_DENIED`.
2. **Mutation de rôle utilisateur** : `updateDoc(/users/u1, { role: "formateur" })` (par le parent ou même par l'admin) -> `PERMISSION_DENIED`.
3. **Shadow Update / Champ fantôme** : `create` sur `/enrollments/e1` avec `{ ..., isPaidByHack: true }` -> `PERMISSION_DENIED`.
4. **Usurpation de parentId** : `create` sur `/children/c1` avec `parentId: "victim_uid"` -> `PERMISSION_DENIED`.
5. **Lecture en masse d'inscriptions par un tiers** : `getDocs(collection(db, 'enrollments'))` sans filtre propriétaire par un parent -> `PERMISSION_DENIED`.
6. **Falsification de statut de paiement par le parent** : `updateDoc(/enrollments/e1, { paymentStatus: "paye" })` -> `PERMISSION_DENIED`.
7. **Empoisonnement d'ID (1.5KB string)** : `setDoc(doc(db, 'children', 'a'.repeat(500)), ...)` -> `PERMISSION_DENIED` via `isValidId()`.
8. **Falsification d'horodatage client** : `create` avec `createdAt: Timestamp(1999-01-01)` -> `PERMISSION_DENIED` (`createdAt == request.time`).
9. **Modification après état terminal** : Formateur tentant de modifier une inscription déjà `status: 'terminee'` -> `PERMISSION_DENIED`.
10. **Création de certificat par un parent** : `setDoc(/certificates/FAKE-01, ...)` par un utilisateur `parent` -> `PERMISSION_DENIED`.
11. **Scraping de certificats** : `getDocs(collection(db, 'certificates'))` par un utilisateur anonyme -> `PERMISSION_DENIED` (`allow list: if isAdmin()`).
12. **Modification des paramètres globaux ou FAQ par non-admin** : `updateDoc(/settings/site, { homeFee: 0 })` ou écriture sur `/settings/faq` par un formateur ou parent -> `PERMISSION_DENIED`.
