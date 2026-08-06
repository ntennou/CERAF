const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');
const presenceService = require('../services/presenceService');
const { uploadsDir } = require('../middleware/upload');

const JWT_SECRET = process.env.SESSION_SECRET || 'a-changer-en-production';
const JWT_EXPIRES_IN = '8h';

// POST /api/auth/login
function login(req, res) {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
  }

  const user = userModel.findByUsername(username);

  if (!user || !userModel.verifyPassword(user, password)) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }

  const token = jwt.sign(
    {
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  presenceService.touch(user.id);

  res.json({
    success: true,
    token,
    ...userModel.toPublic(user)
  });
}

// POST /api/auth/logout
// Stateless (JWT) : rien à faire côté serveur, le frontend supprime le token.
function logout(req, res) {
  res.json({ success: true });
}

// GET /api/auth/me (protégée par le middleware requireAuth)
// Renvoie le profil complet et à jour (photo, matricule, poste, service...).
function me(req, res) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }
  const user = userModel.findById(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Non authentifié.' });
  res.json(userModel.toPublic(user));
}

// PUT /api/auth/me — auto-service : chaque utilisateur peut mettre à jour
// sa propre photo de profil. Le nom affiché et le mot de passe ne sont
// modifiables en self-service que par un administrateur ; pour un
// technicien, ces informations restent gérées par l'administrateur (page
// Utilisateurs), afin d'éviter toute confusion sur l'identité affichée.
function updateMe(req, res) {
  const { password, displayName } = req.body || {};
  const isAdmin = req.session.role === 'admin';

  if (!isAdmin && (password || displayName)) {
    return res.status(403).json({
      error: "Vous ne pouvez modifier que votre photo de profil. Pour changer votre nom ou votre mot de passe, contactez l'administrateur."
    });
  }

  const existing = userModel.findById(req.session.userId);
  if (!existing) return res.status(404).json({ error: 'Compte introuvable.' });

  if (isAdmin && password && password.length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }

  const patch = isAdmin ? { password, displayName } : {};

  if (req.file) {
    if (existing.photoUrl) {
      const oldPath = path.join(uploadsDir, path.basename(existing.photoUrl));
      fs.unlink(oldPath, () => {});
    }
    patch.photoUrl = `/uploads/${req.file.filename}`;
  }

  const user = userModel.update(req.session.userId, patch);
  res.json(userModel.toPublic(user));
}

// PUT /api/auth/location — un utilisateur connecté partage sa position GPS
// actuelle (envoyée par le navigateur), pour que l'administrateur puisse
// localiser les techniciens en ligne. Purement volontaire côté navigateur
// (l'utilisateur doit accepter la demande de géolocalisation).
function updateLocation(req, res) {
  const { latitude, longitude, accuracy } = req.body || {};

  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return res.status(400).json({ error: 'Coordonnées GPS invalides.' });
  }

  presenceService.setLocation(req.session.userId, { latitude, longitude, accuracy });
  presenceService.touch(req.session.userId);
  res.json({ success: true });
}

module.exports = { login, logout, me, updateMe, updateLocation };
