const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'data', 'db.json');

function ensureDB() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      users: [
        {
          id: crypto.randomUUID(),
          username: 'admin',
          passwordHash: bcrypt.hashSync('admin123', 10),
          displayName: 'Administrateur',
          matricule: 'ADM-0001',
          poste: 'Administrateur système',
          service: 'Direction technique',
          photoUrl: null,
          role: 'admin',
          createdAt: new Date().toISOString()
        }
      ],
      elements: [],
      fiches: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    console.log('Base de données initialisée avec un utilisateur par défaut :');
    console.log('  identifiant : admin');
    console.log('  mot de passe : admin123');
  }
}

function readDB() {
  ensureDB();
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));

  // Migration : attribue un rôle aux comptes créés avant l'introduction
  // du système de rôles (l'utilisateur "admin" redevient administrateur).
  let migrated = false;
  db.users.forEach((u) => {
    if (!u.role) {
      u.role = u.username === 'admin' ? 'admin' : 'agent';
      migrated = true;
    }
    if (u.matricule === undefined) { u.matricule = null; migrated = true; }
    if (u.poste === undefined) { u.poste = ''; migrated = true; }
    if (u.service === undefined) { u.service = ''; migrated = true; }
    if (u.photoUrl === undefined) { u.photoUrl = null; migrated = true; }
  });

  // Migration : ajoute la collection des fiches de collecte OLT-FDT / FDT42-FAT
  // pour les bases créées avant l'introduction de cette fonctionnalité.
  if (!Array.isArray(db.fiches)) {
    db.fiches = [];
    migrated = true;
  }

  if (migrated) writeDB(db);

  return db;
}

function writeDB(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

module.exports = { readDB, writeDB, ensureDB };
