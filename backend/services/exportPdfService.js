const PDFDocument = require('pdfkit');
const { formatValue } = require('./exportColumns');

// Génère le PDF du registre complet et le fait suivre (pipe) vers un flux
// de sortie (typiquement la réponse HTTP). Reste indépendant d'Express.
function pipeRegistrePDF(elements, outputStream) {
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
  doc.pipe(outputStream);

  doc.fontSize(16).font('Helvetica-Bold').text('Registre de recensement — Infrastructure Télécom');
  doc.fontSize(9).font('Helvetica').fillColor('#666')
    .text(`Généré le ${new Date().toLocaleString('fr-FR')} — ${elements.length} élément(s)`);
  doc.moveDown(0.8);
  doc.fillColor('#000');

  const cols = [
    { key: 'zone', label: 'Zone', width: 70 },
    { key: 'typeElement', label: 'Type', width: 65 },
    { key: 'identifiant', label: 'Identifiant', width: 90 },
    { key: 'axeDepart', label: 'Départ', width: 95 },
    { key: 'axeArrivee', label: 'Arrivée', width: 95 },
    { key: 'statut', label: 'Statut', width: 65 },
    { key: 'operateur', label: 'Opérateur', width: 65 },
    { key: 'etatCritique', label: 'Critique', width: 55 },
    { key: 'dateReleve', label: 'Date', width: 60 }
  ];

  const startX = 36;
  let y = doc.y;

  function drawRow(values, isHeader) {
    let x = startX;
    doc.fontSize(8.5).font(isHeader ? 'Helvetica-Bold' : 'Helvetica');
    cols.forEach((c, i) => {
      doc.text(String(values[i] ?? ''), x, y, { width: c.width - 6, ellipsis: true });
      x += c.width;
    });
    y += 17;
  }

  drawRow(cols.map((c) => c.label), true);
  const totalWidth = cols.reduce((s, c) => s + c.width, 0);
  doc.moveTo(startX, y).lineTo(startX + totalWidth, y).strokeColor('#cccccc').stroke();
  y += 6;

  if (elements.length === 0) {
    doc.fontSize(9).fillColor('#888').text('Aucun élément enregistré.', startX, y);
  }

  elements.forEach((el) => {
    if (y > 540) {
      doc.addPage();
      y = 40;
      drawRow(cols.map((c) => c.label), true);
      doc.moveTo(startX, y).lineTo(startX + totalWidth, y).strokeColor('#cccccc').stroke();
      y += 6;
    }
    drawRow(cols.map((c) => (c.key === 'etatCritique' ? formatValue('etatCritique', el.etatCritique) : el[c.key])), false);
  });

  doc.end();
}

// Génère la fiche PDF individuelle d'un élément.
function pipeFicheElementPDF(el, outputStream) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.pipe(outputStream);

  doc.fontSize(17).font('Helvetica-Bold').text('Fiche de recensement — Infrastructure Télécom');
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica').fillColor('#666')
    .text(`Généré le ${new Date().toLocaleString('fr-FR')}`);
  doc.moveDown(1);
  doc.fillColor('#000');

  function section(title, rows) {
    doc.fontSize(12).font('Helvetica-Bold').text(title);
    doc.moveDown(0.3);
    doc.fontSize(10).font('Helvetica');
    rows.forEach(([label, value]) => {
      if (value === undefined || value === null || value === '') return;
      doc.font('Helvetica-Bold').text(`${label} : `, { continued: true }).font('Helvetica').text(String(value));
    });
    doc.moveDown(0.8);
  }

  section('Localisation', [
    ['Zone', el.zone],
    ['Quartier', el.quartier],
    ['Latitude', el.lat],
    ['Longitude', el.lng]
  ]);

  section('Axe', [
    ['Référence', el.axeRef],
    ['Point de départ', el.axeDepart],
    ['Point d\'arrivée', el.axeArrivee],
    ['Longueur (m)', el.longueur],
    ['Type de pose', el.typePose]
  ]);

  section('Élément', [
    ['Type', el.typeElement],
    ['Identifiant', el.identifiant],
    ['Statut', el.statut],
    ['Opérateur', el.operateur],
    ['État critique', formatValue('etatCritique', el.etatCritique)],
    ['Description du problème', el.problemeDescription]
  ]);

  section('Complément', [
    ['Date du relevé', el.dateReleve],
    ['Agent', el.agent],
    ['Observations', el.observations],
    ['Enregistré par', el.createdBy],
    ['Créé le', el.createdAt]
  ]);

  doc.end();
}

module.exports = { pipeRegistrePDF, pipeFicheElementPDF };
