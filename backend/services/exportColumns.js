// Colonnes du registre général (éléments)
const COLUMNS = [
  ['zone', 'Zone'],
  ['quartier', 'Quartier'],
  ['lat', 'Latitude'],
  ['lng', 'Longitude'],
  ['axeRef', 'Réf. axe'],
  ['axeDepart', 'Départ'],
  ['axeArrivee', 'Arrivée'],
  ['longueur', 'Longueur (m)'],
  ['typePose', 'Type de pose'],
  ['typeElement', 'Type élément'],
  ['identifiant', 'Identifiant'],
  ['statut', 'Statut'],
  ['operateur', 'Opérateur'],
  ['etatCritique', 'État critique'],
  ['problemeDescription', 'Description du problème'],
  ['dateReleve', 'Date relevé'],
  ['agent', 'Agent'],
  ['observations', 'Observations'],
  ['createdAt', 'Créé le']
];

// Colonnes de la fiche de collecte OLT-FDT
const OLT_FDT_COLUMNS = [
  ['torons', 'Torons'],
  ['brinsFO', 'Brins FO'],
  ['puissanceEmiseOLT', 'Puissance émise OLT en db'],
  ['nomSpliterFDT', 'Nom Spliter FDT'],
  ['puissanceRecueFDT', 'Puissance reçue FDT en db'],
  ['evenements', 'Evénements'],
  ['distance', 'Distance en m'],
  ['pertes', 'Pertes en db'],
  ['pertesTotales', 'Pertes totales en db'],
  ['observations', 'Observations'],
  ['gpon', 'GPON']
];

// Colonnes de la fiche de collecte FDT42-FAT
const FDT42_FAT_COLUMNS = [
  ['typeCable', 'TYPE OF CABLE'],
  ['torons', 'Torons'],
  ['brinsFO', 'Brins FO'],
  ['nomenclatureFAT', 'Nommenclature du FAT'],
  ['nomSpliterFAT', 'Nom Spliter FAT'],
  ['nomSpliterFATFDT', 'Nom Spliter du FAT à la FDT'],
  ['gpon', 'GPON'],
  ['puissanceRecueGPON', 'Puissance reçue du GPON'],
  ['lieuDit', 'Lieu-dit'],
  ['puissanceEmiseFDT', 'Puissance émise FDT en (-)db'],
  ['puissanceRecueFAT', 'Puissance reçu FAT en  (-)db'],
  ['distanceFDTFAT', 'Distance FDT-FAT en m'],
  ['evenements', 'Evénements'],
  ['distance', 'Distance en m'],
  ['pertes', 'Pertes en db'],
  ['pertesTotale', 'Pertes totale en db'],
  ['observations', 'Observations']
];

// Met en forme certaines valeurs pour l'affichage (CSV / Excel / PDF)
function formatValue(key, value) {
  if (key === 'etatCritique') return value === 'oui' ? 'Oui' : value === 'non' ? 'Non' : '';
  return value;
}

function toCSVValue(v) {
  if (v === undefined || v === null) return '';
  const s = String(v).replace(/"/g, '""');
  return /[",;\n]/.test(s) ? `"${s}"` : s;
}

module.exports = { COLUMNS, OLT_FDT_COLUMNS, FDT42_FAT_COLUMNS, formatValue, toCSVValue };
