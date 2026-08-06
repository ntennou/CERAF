const path = require('path');
const fs = require('fs');
const elementModel = require('../models/elementModel');
const { uploadsDir } = require('../middleware/upload');

// GET /api/elements — liste, avec filtres optionnels ?zone=...&type=...
function list(req, res) {
  const { zone, type, operateur, fatCapacite } = req.query;
  res.json(elementModel.findAll({ zone, type, operateur, fatCapacite }));
}

// GET /api/elements/:id
function getOne(req, res) {
  const element = elementModel.findById(req.params.id);
  if (!element) return res.status(404).json({ error: 'Élément introuvable.' });
  res.json(element);
}

// POST /api/elements
function create(req, res) {
  const body = req.body || {};

  if (!body.zone || !body.typeElement) {
    return res.status(400).json({ error: 'La zone et le type d\'élément sont obligatoires.' });
  }

  const element = elementModel.create(
    { ...body, photoUrl: req.file ? `/uploads/${req.file.filename}` : null },
    req.session.username
  );

  res.status(201).json(element);
}

// PUT /api/elements/:id
function update(req, res) {
  const existing = elementModel.findById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Élément introuvable.' });

  const patch = { ...req.body };

  if (req.file) {
    // Supprime l'ancienne photo si elle existe
    if (existing.photoUrl) {
      const oldPath = path.join(uploadsDir, path.basename(existing.photoUrl));
      fs.unlink(oldPath, () => {});
    }
    patch.photoUrl = `/uploads/${req.file.filename}`;
  }

  const updated = elementModel.update(req.params.id, patch);
  res.json(updated);
}

// DELETE /api/elements/:id (réservé à l'administrateur)
function remove(req, res) {
  const removed = elementModel.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Élément introuvable.' });

  if (removed.photoUrl) {
    const filePath = path.join(uploadsDir, path.basename(removed.photoUrl));
    fs.unlink(filePath, () => {});
  }

  res.json(removed);
}

module.exports = { list, getOne, create, update, remove };
