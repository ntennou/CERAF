const jwt = require('jsonwebtoken');
const presenceService = require('../services/presenceService');

const JWT_SECRET = process.env.SESSION_SECRET || 'a-changer-en-production';

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Non authentifié. Veuillez vous connecter.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    // On reconstitue req.session pour que le reste du code (contrôleurs)
    // n'ait pas besoin d'être modifié : req.session.userId, .username, etc.
    req.session = {
      userId: payload.userId,
      username: payload.username,
      displayName: payload.displayName,
      role: payload.role
    };
    // Chaque requête authentifiée met à jour la présence ("dernière activité").
    presenceService.touch(payload.userId);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Session invalide ou expirée. Veuillez vous reconnecter.' });
  }
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.userId && req.session.role === 'admin') return next();
  return res.status(403).json({ error: 'Accès réservé à l\'administrateur.' });
}

module.exports = { requireAuth, requireAdmin };
