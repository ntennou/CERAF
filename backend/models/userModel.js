const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { readDB, writeDB } = require('../db');

const ROLES = ['admin', 'agent'];

function toPublic(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    matricule: user.matricule || null,
    poste: user.poste || '',
    service: user.service || '',
    photoUrl: user.photoUrl || null,
    role: user.role || 'agent',
    createdAt: user.createdAt || null
  };
}

function findAll() {
  const db = readDB();
  return db.users.map(toPublic);
}

function findById(id) {
  const db = readDB();
  return db.users.find((u) => u.id === id) || null;
}

function findByUsername(username) {
  const db = readDB();
  return db.users.find((u) => u.username.toLowerCase() === String(username).toLowerCase()) || null;
}

function usernameExists(username) {
  return !!findByUsername(username);
}

function matriculeExists(matricule, excludeId) {
  if (!matricule) return false;
  const db = readDB();
  return db.users.some(
    (u) => u.matricule && u.matricule.toLowerCase() === String(matricule).toLowerCase() && u.id !== excludeId
  );
}

function create({ username, password, displayName, role, matricule, poste, service, photoUrl }) {
  const db = readDB();

  const user = {
    id: crypto.randomUUID(),
    username,
    passwordHash: bcrypt.hashSync(password, 10),
    displayName: displayName || username,
    matricule: matricule || null,
    poste: poste || '',
    service: service || '',
    photoUrl: photoUrl || null,
    role: ROLES.includes(role) ? role : 'agent',
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  writeDB(db);
  return user;
}

function updateRole(id, role) {
  const db = readDB();
  const user = db.users.find((u) => u.id === id);
  if (!user) return null;

  user.role = role;
  writeDB(db);
  return user;
}

function update(id, { displayName, password, matricule, poste, service, photoUrl }) {
  const db = readDB();
  const user = db.users.find((u) => u.id === id);
  if (!user) return null;

  if (displayName !== undefined) user.displayName = displayName;
  if (password) user.passwordHash = bcrypt.hashSync(password, 10);
  if (matricule !== undefined) user.matricule = matricule || null;
  if (poste !== undefined) user.poste = poste;
  if (service !== undefined) user.service = service;
  if (photoUrl !== undefined) user.photoUrl = photoUrl;

  writeDB(db);
  return user;
}

function remove(id) {
  const db = readDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;

  const [removed] = db.users.splice(idx, 1);
  writeDB(db);
  return removed;
}

function verifyPassword(user, password) {
  return !!user && bcrypt.compareSync(password, user.passwordHash);
}

module.exports = {
  ROLES,
  toPublic,
  findAll,
  findById,
  findByUsername,
  usernameExists,
  matriculeExists,
  create,
  updateRole,
  update,
  remove,
  verifyPassword
};
