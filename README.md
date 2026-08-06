# Telecom Backend — projet séparé frontend / backend

Ce projet a été divisé en deux applications indépendantes :

```
telecom-backend-v4/
├── backend/     API Express (architecture en couches, auth par session)
└── frontend/    Fichiers statiques (HTML/CSS/JS) + petit serveur statique
```

Les deux communiquent uniquement via l'API HTTP (`/api/...`) et le dossier
`/uploads` du backend (photos des éléments).

## Architecture du backend

Le backend suit une architecture en couches classique : les routes ne
contiennent aucune logique métier, elles ne font que déclarer les chemins,
appliquer les middlewares (auth, upload) et déléguer aux contrôleurs.

```
backend/
├── server.js            Point d'entrée : Express, CORS, session, montage des routes
├── db.js                Accès bas niveau au fichier JSON (data/db.json)
├── routes/               Déclaration des endpoints, aucune logique métier
│   ├── auth.js
│   ├── users.js
│   ├── elements.js
│   ├── fiches.js
│   ├── stats.js
│   └── export.js
├── controllers/          Logique métier HTTP (req/res), consomment les modèles
│   ├── authController.js
│   ├── usersController.js
│   ├── elementsController.js
│   ├── fichesController.js
│   ├── statsController.js
│   └── exportController.js
├── models/                Accès aux données par entité (users, elements, fiches)
│   ├── userModel.js
│   ├── elementModel.js
│   └── ficheModel.js
├── services/               Logique métier réutilisable, indépendante d'Express
│   ├── exportColumns.js
│   ├── exportSpreadsheetService.js   (CSV / Excel)
│   └── exportPdfService.js
├── middleware/
│   ├── auth.js            requireAuth / requireAdmin
│   └── upload.js           configuration Multer (upload de photo)
└── uploads/                 fichiers uploadés (photos)
```

Flux d'une requête : `routes` → `middleware` (auth, upload) → `controllers`
(validation, orchestration) → `models` (lecture/écriture des données) ou
`services` (génération CSV/Excel/PDF).

## Gestion des comptes : droits de l'administrateur

**L'auto-inscription a été retirée.** Il n'existe plus de route
`/api/auth/register`, ni de page d'inscription publique. Un compte
technicien ne peut être créé que par un administrateur, depuis la page
*Utilisateurs* (`utilisateurs.html`), réservée au rôle `admin`.

L'administrateur a tous les droits sur les comptes :
- **Créer** un technicien : `POST /api/users`
- **Modifier** un technicien (nom affiché, mot de passe) : `PUT /api/users/:id`
- **Changer le rôle** (technicien ↔ administrateur) : `PUT /api/users/:id/role`
- **Supprimer** un technicien : `DELETE /api/users/:id`

Toutes ces routes sont protégées par les middlewares `requireAuth` +
`requireAdmin` (voir `middleware/auth.js`) : un compte non-administrateur
reçoit une erreur `403` sur chacune d'elles.

## Démarrage

### 1. Backend (API) — port 3000 par défaut

```bash
cd backend
cp .env.example .env   # puis ajuster les valeurs si besoin
npm install
npm start
```

Variables d'environnement (`backend/.env`, voir `backend/.env.example`) :
- `PORT` : port d'écoute (défaut `3000`)
- `NODE_ENV` : `development` ou `production`
- `SESSION_SECRET` : secret de session (⚠️ à régénérer en production, ex.
  `openssl rand -hex 32`)
- `FRONTEND_ORIGINS` : origine(s) autorisée(s) en CORS pour le frontend,
  séparées par des virgules (défaut `http://localhost:5500`)

`NODE_ENV=production` active `Secure` + `SameSite=None` sur le cookie de
session (nécessaire en HTTPS si frontend et backend sont sur des domaines
différents).

### 2. Frontend — port 5500 par défaut

```bash
cd frontend
cp .env.example .env   # puis ajuster l'URL de l'API si besoin
npm install
npm start
```

Variables d'environnement (`frontend/.env`, voir `frontend/.env.example`) :
- `PORT` : port d'écoute du serveur statique (défaut `5500`)
- `API_BASE_URL` : URL publique du backend (défaut `http://localhost:3000`)

Puis ouvrir http://localhost:5500

Le frontend peut aussi être servi par n'importe quel serveur statique
(Nginx, Apache, un CDN, `npx serve`, etc.) — `server.js` n'est qu'une
option simple fournie par défaut.

## Configuration de l'URL de l'API

Le frontend appelle l'API via une URL configurable dans `frontend/.env`
(`API_BASE_URL`). Le serveur statique du frontend génère `config.js` à la
volée à partir de cette variable :

```js
window.API_BASE_URL = 'http://localhost:3000';
```

En production, changez `API_BASE_URL` pour l'URL publique de votre backend
(ex. `https://api.mondomaine.com`) et mettez à jour `FRONTEND_ORIGINS` côté
backend avec l'URL publique du frontend (ex. `https://app.mondomaine.com`).

## Points importants de la séparation

- **Authentification par session/cookie** : le backend utilise
  `express-session`. Comme le frontend et le backend sont maintenant sur des
  origines différentes, le cookie de session doit voyager en cross-origin :
  - CORS est configuré avec `credentials: true` côté backend, restreint aux
    origines listées dans `FRONTEND_ORIGINS`.
  - Toutes les requêtes `fetch` du frontend utilisent `credentials: 'include'`
    (au lieu de `same-origin` dans l'ancienne version monolithique).
  - En production (HTTPS), le cookie doit être `SameSite=None; Secure`
    (géré automatiquement via `NODE_ENV=production`).
- **Fichiers uploadés** (`photoUrl`) et **liens d'export** (PDF/Excel/CSV)
  pointent maintenant vers l'URL complète du backend plutôt que vers un
  chemin relatif, via la fonction `apiUrl()` dans `script.js`.
- Le backend ne sert plus les fichiers du dossier `public/` : c'est
  désormais le rôle exclusif du frontend.

## Identifiants par défaut

- Identifiant : `admin`
- Mot de passe : `admin123`
