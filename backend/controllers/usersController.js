const path = require('path');
const fs = require('fs');
const userModel = require('../models/userModel');
const presenceService = require('../services/presenceService');
const { uploadsDir } = require('../middleware/upload');

// GET /api/users — liste des comptes (sans les mots de passe), avec le
// statut "en ligne" (basé sur la dernière activité vue par le serveur).
function list(req, res) {
  const users = userModel.findAll().map((u) => ({
    ...u,
    online: presenceService.isOnline(u.id),
    lastSeenAt: presenceService.getLastSeen(u.id),
    location: presenceService.getLocation(u.id)
  }));
  res.json(users);
}

// POST /api/users — création d'un compte technicien par l'administrateur.
// L'auto-inscription a été retirée : seul un administrateur peut créer un compte.
function create(req, res) {
  const { username, password, displayName, role, matricule, poste, service } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }
  if (userModel.usernameExists(username)) {
    return res.status(409).json({ error: 'Cet identifiant est déjà utilisé.' });
  }
  if (matricule && userModel.matriculeExists(matricule)) {
    return res.status(409).json({ error: 'Ce matricule est déjà attribué à un autre compte.' });
  }
  if (role && !userModel.ROLES.includes(role)) {
    return res.status(400).json({ error: 'Rôle invalide.' });
  }

  const user = userModel.create({
    username,
    password,
    displayName,
    role: role || 'agent', // rôle technicien/agent par défaut
    matricule,
    poste,
    service,
    photoUrl: req.file ? `/uploads/${req.file.filename}` : null
  });

  res.status(201).json(userModel.toPublic(user));
}

// PUT /api/users/:id — modifier un compte (nom affiché, matricule, poste, service, photo, mot de passe)
function update(req, res) {
  const { displayName, password, matricule, poste, service } = req.body || {};

  if (password && password.length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }

  const existing = userModel.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Compte introuvable.' });

  if (matricule && userModel.matriculeExists(matricule, existing.id)) {
    return res.status(409).json({ error: 'Ce matricule est déjà attribué à un autre compte.' });
  }

  const patch = { displayName, password, matricule, poste, service };

  if (req.file) {
    // Supprime l'ancienne photo si elle existe
    if (existing.photoUrl) {
      const oldPath = path.join(uploadsDir, path.basename(existing.photoUrl));
      fs.unlink(oldPath, () => {});
    }
    patch.photoUrl = `/uploads/${req.file.filename}`;
  }

  const user = userModel.update(req.params.id, patch);
  res.json(userModel.toPublic(user));
}

// PUT /api/users/:id/role — changer le rôle d'un compte (agent <-> admin)
function updateRole(req, res) {
  const { role } = req.body || {};
  if (!userModel.ROLES.includes(role)) {
    return res.status(400).json({ error: 'Rôle invalide.' });
  }

  const user = userModel.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Compte introuvable.' });

  if (user.id === req.session.userId && role !== 'admin') {
    return res.status(400).json({ error: 'Vous ne pouvez pas retirer vos propres droits administrateur.' });
  }

  const updated = userModel.updateRole(req.params.id, role);
  res.json(userModel.toPublic(updated));
}

// DELETE /api/users/:id — supprimer un compte
function remove(req, res) {
  const existing = userModel.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Compte introuvable.' });

  if (existing.id === req.session.userId) {
    return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte.' });
  }

  if (existing.photoUrl) {
    const filePath = path.join(uploadsDir, path.basename(existing.photoUrl));
    fs.unlink(filePath, () => {});
  }

  const removed = userModel.remove(req.params.id);
  res.json({ id: removed.id, username: removed.username });
}

module.exports = { list, create, update, updateRole, remove };
