const elementModel = require('../models/elementModel');
const ficheModel = require('../models/ficheModel');
const { buildRegistreCSV, buildRegistreXLSX, buildFicheXLSX } = require('../services/exportSpreadsheetService');
const { pipeRegistrePDF, pipeFicheElementPDF } = require('../services/exportPdfService');

// GET /api/export/csv
function exportCsv(req, res) {
  const elements = elementModel.findAll();
  const csv = buildRegistreCSV(elements);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="recensement-telecom.csv"');
  res.send(csv);
}

// GET /api/export/xlsx
function exportXlsx(req, res) {
  const elements = elementModel.findAll();
  const buffer = buildRegistreXLSX(elements);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="recensement-telecom.xlsx"');
  res.send(buffer);
}

// GET /api/export/pdf — registre complet
function exportPdf(req, res) {
  const elements = elementModel.findAll();

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="recensement-telecom.pdf"');
  pipeRegistrePDF(elements, res);
}

// GET /api/export/pdf/:id — fiche individuelle d'un élément
function exportPdfOne(req, res) {
  const el = elementModel.findById(req.params.id);
  if (!el) return res.status(404).json({ error: 'Élément introuvable.' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="fiche-${el.identifiant || el.id}.pdf"`);
  pipeFicheElementPDF(el, res);
}

// GET /api/export/fiche/:id/xlsx — fiche de collecte OLT-FDT / FDT42-FAT
function exportFicheXlsx(req, res) {
  const fiche = ficheModel.findById(req.params.id);
  if (!fiche) return res.status(404).json({ error: 'Fiche introuvable.' });

  const { buffer, sheetName } = buildFicheXLSX(fiche);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="fiche-${sheetName}-${fiche.id}.xlsx"`);
  res.send(buffer);
}

module.exports = { exportCsv, exportXlsx, exportPdf, exportPdfOne, exportFicheXlsx };
