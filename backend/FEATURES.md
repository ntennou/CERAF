# Recensement Télécom — Backend v3

Application de recensement d'infrastructure télécom (FAT, poteaux, chambres,
NRO, BPE, répartiteurs, pylônes, locaux techniques, câbles...) avec un vrai
backend : authentification (connexion + inscription), base de données,
upload de photos, tableau de bord, export CSV/PDF, et lien direct vers
Google Earth pour chaque coordonnée GPS.

## Démarrage

Prérequis : [Node.js](https://nodejs.org) (version 18 ou plus récente).

```bash
npm install
npm start
```

Puis ouvrez : http://localhost:3000

## Compte par défaut

- Identifiant : `admin`
- Mot de passe : `admin123`
- Rôle : **Administrateur**

Ce compte est créé automatiquement au premier démarrage. N'importe quel
agent de terrain peut créer son propre compte via **"S'inscrire"** — il
reçoit alors le rôle **Agent** par défaut. Seul un administrateur peut
promouvoir un agent au rôle administrateur (page **Utilisateurs**).

> Si vous mettez à jour une installation existante (base `data/db.json`
> déjà créée avant cette version), le compte `admin` récupère
> automatiquement le rôle administrateur au prochain démarrage — pas de
> manipulation nécessaire. Déconnectez-vous puis reconnectez-vous pour que
> votre session reflète votre rôle.

## Fonctionnalités

- **Connexion et inscription** : session sécurisée côté serveur, mots de
  passe hashés avec bcrypt (jamais stockés en clair). N'importe quel agent
  de terrain peut créer son propre compte.
- **Rôles** : chaque compte est **Agent** ou **Administrateur**.
  - Un **agent** peut créer, consulter, modifier et supprimer les fiches.
  - Un **administrateur** a en plus accès à la page **Utilisateurs** :
    liste de tous les comptes, promotion/rétrogradation de rôle,
    suppression de comptes (impossible de se retirer ses propres droits ou
    de se supprimer soi-même, par sécurité).
- **Tableau de bord** : nombre total d'éléments, en service, à surveiller,
  **problèmes critiques**, agents inscrits, répartition par type et par
  zone (graphiques en barres), **détail par type d'élément avec le nombre
  de problèmes critiques associés**, et les 6 derniers éléments ajoutés.
- **Fiche de recensement** : zone (arrondissements de Yaoundé), axe (point
  de départ / point d'arrivée / longueur), et 11 types d'éléments avec des
  champs spécifiques : FAT, Poteau, Chambre de tirage, Armoire de rue,
  Regard, NRO, BPE, Répartiteur, Pylône, Local technique, Câble.
- **État critique** : chaque fiche indique si un problème critique a été
  constaté (Oui/Non), avec une description libre du problème si c'est le
  cas. Visible dans le registre, le tableau de bord et tous les exports.
- **Coordonnées GPS automatiques** : en sélectionnant une zone
  (arrondissement), la latitude/longitude du centre approximatif de la
  zone se remplit automatiquement — à ajuster ensuite avec le relevé GPS
  réel du terrain. L'auto-remplissage s'arrête dès que l'agent modifie la
  valeur à la main.
- **Photo** : chaque fiche peut inclure une photo (glisser-déposer ou
  sélection), avec aperçu immédiat et stockage réel sur le serveur
  (dossier `uploads/`).
- **Bouton Google Earth** : ouvre directement les coordonnées GPS saisies
  dans Google Earth (nouvel onglet), aussi bien depuis le formulaire que
  depuis chaque ligne du registre.
- **Registre** : liste de toutes les fiches enregistrées par tous les
  agents, avec photo miniature, état critique, filtres par zone/type,
  suppression, fiche PDF individuelle et lien Google Earth.
- **Export CSV** de l'ensemble du registre (compatible Excel, avec accents).
- **Export Excel (.xlsx)** natif de l'ensemble du registre.
- **Export PDF** du registre complet, ou d'une fiche individuelle.

## Structure du projet

```
server.js              → point d'entrée du serveur Express
db.js                   → couche d'accès aux données (fichier JSON)
data/db.json             → base de données (créée automatiquement)
uploads/                → photos envoyées par les agents (créé automatiquement)
middleware/auth.js       → protection des routes par session + rôle admin
routes/auth.js           → connexion / inscription / déconnexion / session
routes/elements.js       → CRUD des éléments + upload de photo (multer)
routes/export.js         → export CSV, Excel et PDF
routes/stats.js          → statistiques pour le tableau de bord
routes/users.js           → gestion des comptes (admin uniquement)
public/                  → pages HTML/CSS/JS servies au navigateur
  ├─ login.html            → connexion
  ├─ inscription.html       → création de compte
  ├─ dashboard.html         → tableau de bord
  ├─ formulaire.html        → nouvelle fiche
  ├─ registre.html          → liste des fiches
  ├─ utilisateurs.html       → gestion des comptes (admin uniquement)
  ├─ style.css / script.js  → styles et logique partagés
```

## Notes techniques

- Les données sont stockées dans `data/db.json` et les photos dans
  `uploads/`. Pour un usage en production avec plusieurs agents
  simultanés, il est recommandé de migrer vers une vraie base de données
  (PostgreSQL, MySQL...) et un stockage objet (S3, etc.).
- Le lien Google Earth utilise le format d'URL public
  `https://earth.google.com/web/@lat,lng,...` — aucune clé API requise.
- Le secret de session (`SESSION_SECRET`) est codé en dur pour la démo — à
  changer via une variable d'environnement avant tout déploiement réel.
- Limite de taille des photos : 8 Mo, formats image uniquement.
- Aucune donnée n'est envoyée vers l'extérieur : tout tourne en local.
