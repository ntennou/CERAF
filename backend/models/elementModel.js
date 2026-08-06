const crypto = require('crypto');
const { readDB, writeDB } = require('../db');

function findAll({ zone, type, operateur, fatCapacite } = {}) {
  const db = readDB();
  let results = db.elements;

  if (zone) results = results.filter((e) => e.zone === zone);
  if (type) results = results.filter((e) => e.typeElement === type);
  if (operateur) results = results.filter((e) => e.operateur === operateur);
  if (fatCapacite) results = results.filter((e) => String(e.fatCapacite) === String(fatCapacite));

  return [...results].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function findById(id) {
  const db = readDB();
  return db.elements.find((e) => e.id === id) || null;
}

function create(data, createdBy) {
  const db = readDB();
  const now = new Date().toISOString();

  const element = {
    id: crypto.randomUUID(),
    ...data,
    createdBy,
    createdAt: now,
    updatedAt: now
  };

  db.elements.push(element);
  writeDB(db);
  return element;
}

function update(id, patch) {
  const db = readDB();
  const idx = db.elements.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const updated = {
    ...db.elements[idx],
    ...patch,
    id: db.elements[idx].id,
    updatedAt: new Date().toISOString()
  };

  db.elements[idx] = updated;
  writeDB(db);
  return updated;
}

function remove(id) {
  const db = readDB();
  const idx = db.elements.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const [removed] = db.elements.splice(idx, 1);
  writeDB(db);
  return removed;
}

module.exports = { findAll, findById, create, update, remove };
