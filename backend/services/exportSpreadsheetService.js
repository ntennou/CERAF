const XLSX = require('xlsx');
const {
  COLUMNS,
  OLT_FDT_COLUMNS,
  FDT42_FAT_COLUMNS,
  formatValue,
  toCSVValue
} = require('./exportColumns');

// ---------- Registre général : CSV ----------
function buildRegistreCSV(elements) {
  const header = COLUMNS.map((c) => c[1]).join(';');
  const rows = elements.map((el) => COLUMNS.map((c) => toCSVValue(formatValue(c[0], el[c[0]]))).join(';'));
  // \uFEFF = BOM pour un bon affichage des accents dans Excel
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

// ---------- Registre général : Excel (.xlsx) ----------
function buildRegistreXLSX(elements) {
  const rows = elements.map((el) => {
    const row = {};
    COLUMNS.forEach(([key, label]) => {
      row[label] = formatValue(key, el[key]) ?? '';
    });
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: COLUMNS.map((c) => c[1]) });
  worksheet['!cols'] = COLUMNS.map(() => ({ wch: 20 }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Registre');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

// Construit le classeur au format exact de la fiche terrain OLT-FDT :
// 8 lignes d'entête fusionnées (A:J) puis le tableau des mesures.
function buildOltFdtWorksheet(fiche) {
  const e = fiche.entete || {};
  const aoa = [
    [`CENTRE : ${e.centre || ''}`],
    [`ARTERE TRANSPORT : ${e.artereTransport || ''}`],
    [`NOM DE L'ARTERE : ${e.nomArtere || ''}`],
    [`LONGUEUR DE L'ARTERE EN METRE (m) : ${e.longueurArtere || ''}`],
    [`CABLE : ${e.cable || ''}`],
    [`CAPACITE (En brins) : ${e.capacite || ''}`],
    [`IDENTIFICATION FDT : ${e.identificationFDT || ''}`],
    [`DATE (PERIODE) : ${e.datePeriode || ''}`],
    OLT_FDT_COLUMNS.map((c) => c[1])
  ];

  (fiche.lignes || []).forEach((ligne) => {
    aoa.push(OLT_FDT_COLUMNS.map(([key]) => ligne[key] ?? ''));
  });

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const lastCol = OLT_FDT_COLUMNS.length - 1;
  worksheet['!merges'] = [0, 1, 2, 3, 4, 5, 6, 7].map((r) => ({
    s: { r, c: 0 },
    e: { r, c: lastCol }
  }));
  worksheet['!cols'] = OLT_FDT_COLUMNS.map(() => ({ wch: 18 }));
  return worksheet;
}

// Construit le classeur au format exact de la fiche terrain FDT42-FAT :
// 6 lignes d'entête fusionnées (B:Q) puis le tableau des mesures (col. A = regroupement câble).
function buildFdt42FatWorksheet(fiche) {
  const e = fiche.entete || {};
  const lastCol = FDT42_FAT_COLUMNS.length - 1;
  const aoa = [
    ['', `CENTRE : ${e.centre || ''}`],
    ['', `ARTERE DISTRIBUTION : ${e.artereDistribution || ''}`],
    ['', `IDENTIFICATION FDT : ${e.identificationFDT || ''}`],
    ['', `CABLE : ${e.cable || ''}`],
    ['', `CAPACITE (En brins) : ${e.capacite || ''}`],
    ['', `DATE (PERIODE) : ${e.datePeriode || ''}`],
    FDT42_FAT_COLUMNS.map((c) => c[1])
  ];

  (fiche.lignes || []).forEach((ligne) => {
    aoa.push(FDT42_FAT_COLUMNS.map(([key]) => ligne[key] ?? ''));
  });

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet['!merges'] = [0, 1, 2, 3, 4, 5].map((r) => ({
    s: { r, c: 1 },
    e: { r, c: lastCol }
  }));
  worksheet['!cols'] = FDT42_FAT_COLUMNS.map(() => ({ wch: 18 }));
  return worksheet;
}

// ---------- Fiche de collecte OLT-FDT / FDT42-FAT (.xlsx) ----------
function buildFicheXLSX(fiche) {
  const isOltFdt = fiche.type === 'olt-fdt';
  const worksheet = isOltFdt ? buildOltFdtWorksheet(fiche) : buildFdt42FatWorksheet(fiche);
  const sheetName = isOltFdt ? 'OLT-FDT' : 'FDT42-FAT';

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  return { buffer: XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }), sheetName };
}

module.exports = { buildRegistreCSV, buildRegistreXLSX, buildFicheXLSX };
