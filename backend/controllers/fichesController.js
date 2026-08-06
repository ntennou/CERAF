const ficheModel = require('../models/ficheModel');

// GET /api/fiches — liste, avec filtre optionnel ?type=olt-fdt|fdt42-fat
function list(req, res) {
  const { type, centre, capacite } = req.query;
  res.json(ficheModel.findAll({ type, centre, capacite }));
}

// GET /api/fiches/:id
function getOne(req, res) {
  const fiche = ficheModel.findById(req.params.id);
  if (!fiche) return res.status(404).json({ error: 'Fiche introuvable.' });
  res.json(fiche);
}

// POST /api/fiches
function create(req, res) {
  const { type, entete, lignes } = req.body || {};

  if (!ficheModel.TYPES_VALIDES.includes(type)) {
    return res.status(400).json({ error: 'Type de fiche invalide (attendu : olt-fdt ou fdt42-fat).' });
  }

  const fiche = ficheModel.create({ type, entete, lignes }, req.session.username);
  res.status(201).json(fiche);
}

// PUT /api/fiches/:id
function update(req, res) {
  const existing = ficheModel.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Fiche introuvable.' });

  const { entete, lignes } = req.body || {};
  const updated = ficheModel.update(req.params.id, { entete, lignes });
  res.json(updated);
}

// DELETE /api/fiches/:id (réservé à l'administrateur)
function remove(req, res) {
  const removed = ficheModel.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Fiche introuvable.' });
  res.json(removed);
}

module.exports = { list, getOne, create, update, remove };
