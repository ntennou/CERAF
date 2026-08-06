const elementModel = require('../models/elementModel');
const userModel = require('../models/userModel');

// GET /api/stats
function getStats(req, res) {
  const elements = elementModel.findAll();

  const byType = {};
  const byZone = {};
  const byStatut = {};
  const byTypeCritique = {};

  elements.forEach((el) => {
    if (el.typeElement) {
      byType[el.typeElement] = (byType[el.typeElement] || 0) + 1;
      if (el.etatCritique === 'oui') {
        byTypeCritique[el.typeElement] = (byTypeCritique[el.typeElement] || 0) + 1;
      }
    }
    if (el.zone) byZone[el.zone] = (byZone[el.zone] || 0) + 1;
    if (el.statut) byStatut[el.statut] = (byStatut[el.statut] || 0) + 1;
  });

  const recent = [...elements]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);

  const critiques = elements.filter((el) => el.etatCritique === 'oui').length;

  const alertes = elements.filter(
    (el) =>
      el.statut === 'hors-service' ||
      el.statut === 'verifier' ||
      el.poteauEtat === 'a-remplacer' ||
      el.etatCritique === 'oui'
  ).length;

  res.json({
    total: elements.length,
    enService: byStatut.service || 0,
    alertes,
    critiques,
    utilisateurs: userModel.findAll().length,
    byType,
    byZone,
    byStatut,
    byTypeCritique,
    recent
  });
}

module.exports = { getStats };
