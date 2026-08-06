const crypto = require('crypto');
const { readDB, writeDB } = require('../db');

const TYPES_VALIDES = ['olt-fdt', 'fdt42-fat'];

function findAll({ type, centre, capacite } = {}) {
  const db = readDB();
  let results = db.fiches;

  if (type) results = results.filter((f) => f.type === type);
  if (centre) {
    const needle = centre.toLowerCase();
    results = results.filter((f) => (f.entete?.centre || '').toLowerCase().includes(needle));
  }
  if (capacite) results = results.filter((f) => String(f.entete?.capacite) === String(capacite));

  return [...results].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function findById(id) {
  const db = readDB();
  return db.fiches.find((f) => f.id === id) || null;
}

function create({ type, entete, lignes }, createdBy) {
  const db = readDB();
  const now = new Date().toISOString();

  const fiche = {
    id: crypto.randomUUID(),
    type,
    entete: entete || {},
    lignes: Array.isArray(lignes) ? lignes : [],
    createdBy,
    createdAt: now,
    updatedAt: now
  };

  db.fiches.push(fiche);
  writeDB(db);
  return fiche;
}

function update(id, { entete, lignes }) {
  const db = readDB();
  const idx = db.fiches.findIndex((f) => f.id === id);
  if (idx === -1) return null;

  const updated = {
    ...db.fiches[idx],
    entete: entete !== undefined ? entete : db.fiches[idx].entete,
    lignes: Array.isArray(lignes) ? lignes : db.fiches[idx].lignes,
    updatedAt: new Date().toISOString()
  };

  db.fiches[idx] = updated;
  writeDB(db);
  return updated;
}

function remove(id) {
  const db = readDB();
  const idx = db.fiches.findIndex((f) => f.id === id);
  if (idx === -1) return null;

  const [removed] = db.fiches.splice(idx, 1);
  writeDB(db);
  return removed;
}

module.exports = { TYPES_VALIDES, findAll, findById, create, update, remove };
