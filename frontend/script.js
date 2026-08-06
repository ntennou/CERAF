/* ---------- OUTILS COMMUNS ---------- */

// Mémorise l'utilisateur courant (rempli par requireSession) pour adapter
// l'affichage des actions réservées à l'administrateur (ex: suppression).
let currentUser = null;

// URL de base du backend (API), définie dans config.js. Le frontend et le
// backend sont désormais deux applications séparées (origines différentes),
// donc tous les chemins d'API doivent être des URLs absolues, et les cookies
// de session doivent être envoyés en cross-origin ('include').
const API_BASE = (typeof window !== 'undefined' && window.API_BASE_URL) || '';

function apiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path; // déjà une URL absolue
  return API_BASE + path;
}

// Authentification par token JWT stocké dans localStorage (plus de cookie de
// session : le frontend et le backend sont sur deux domaines différents sur
// Render, et les navigateurs bloquent désormais les cookies cross-site tiers).
function getToken() {
  return localStorage.getItem('authToken');
}
function setToken(token) {
  localStorage.setItem('authToken', token);
}
function clearToken() {
  localStorage.removeItem('authToken');
}

async function api(path, options = {}) {
  const token = getToken();
  const res = await fetch(apiUrl(path), {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Une erreur est survenue.');
  return data;
}

// Variante pour les requêtes multipart (upload de fichier) : pas de Content-Type
// manuel, le navigateur fixe lui-même la frontière (boundary).
async function apiMultipart(path, formData, method = 'POST') {
  const token = getToken();
  const res = await fetch(apiUrl(path), {
    method,
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    body: formData
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Une erreur est survenue.');
  return data;
}

async function requireSession(agentTagEl) {
  try {
    const me = await api('/api/auth/me');
    currentUser = me;
    if (agentTagEl) agentTagEl.textContent = 'Agent : ' + (me.displayName || me.username);
    applyAdminVisibility(me);
    startPresenceHeartbeat();
    return me;
  } catch {
    clearToken();
    window.location.href = 'login.html';
    return null;
  }
}

// Tant qu'une page reste ouverte, on "signale" toutes les 60s que
// l'utilisateur est toujours actif (le backend en déduit qui est en ligne),
// et on partage sa position GPS si le navigateur l'autorise (pour que
// l'administrateur puisse localiser les techniciens sur le terrain).
// Les échecs sont ignorés silencieusement : on ne déconnecte pas
// l'utilisateur pour un simple souci réseau ou un refus de géolocalisation.
let presenceHeartbeatStarted = false;
function startPresenceHeartbeat() {
  if (presenceHeartbeatStarted) return;
  presenceHeartbeatStarted = true;

  reportLocation(); // partage la position dès l'ouverture de la page
  setInterval(() => {
    api('/api/auth/me').catch(() => {});
    reportLocation();
  }, 60000);
}

function reportLocation() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      api('/api/auth/location', {
        method: 'PUT',
        body: JSON.stringify({ latitude, longitude, accuracy })
      }).catch(() => {});
    },
    () => {
      // Position refusée ou indisponible : on n'insiste pas, l'admin verra
      // simplement "position non partagée" pour cet utilisateur.
    },
    { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
  );
}

// Affiche les liens/éléments réservés à l'administrateur (class="admin-only")
function applyAdminVisibility(me) {
  const isAdmin = me && me.role === 'admin';
  document.querySelectorAll('.admin-only').forEach((el) => {
    el.hidden = !isAdmin;
  });
}

function wireLogout() {
  const logoutLink = document.getElementById('logout-link');
  if (!logoutLink) return;
  logoutLink.addEventListener('click', async (e) => {
    e.preventDefault();
    clearToken();
    window.location.href = 'login.html';
  });
}

function googleEarthUrl(lat, lng) {
  const la = parseFloat(lat);
  const lo = parseFloat(lng);
  if (Number.isNaN(la) || Number.isNaN(lo)) return null;
  return `https://earth.google.com/web/@${la},${lo},500a,1000d,35y,0h,0t,0r`;
}

const TYPE_LABELS = {
  fdt: 'FDT', fat: 'FAT', poteau: 'Poteau', chambre: 'Chambre de tirage', armoire: 'Armoire de rue',
  regard: 'Regard', nro: 'NRO', bpe: 'BPE', repartiteur: 'Répartiteur',
  pylone: 'Pylône', local: 'Local technique', cable: 'Câble'
};

const STATUT_LABELS = {
  service: 'En service', construction: 'En construction', planifie: 'Planifié',
  'hors-service': 'Hors service', verifier: 'À vérifier'
};

const ZONE_LABELS = {
  'yaounde-1': 'Yaoundé I', 'yaounde-2': 'Yaoundé II', 'yaounde-3': 'Yaoundé III',
  'yaounde-4': 'Yaoundé IV', 'yaounde-5': 'Yaoundé V', 'yaounde-6': 'Yaoundé VI',
  'yaounde-7': 'Yaoundé VII', 'hors-zone': 'Hors zone urbaine'
};

// Coordonnées approximatives du centre de chaque arrondissement (à ajuster
// avec le relevé GPS réel de l'agent sur le terrain).
const ZONE_COORDS = {
  'yaounde-1': { lat: '3.8730', lng: '11.5194' },
  'yaounde-2': { lat: '3.8480', lng: '11.4850' },
  'yaounde-3': { lat: '3.8380', lng: '11.5230' },
  'yaounde-4': { lat: '3.8600', lng: '11.5450' },
  'yaounde-5': { lat: '3.8950', lng: '11.5100' },
  'yaounde-6': { lat: '3.9100', lng: '11.5350' },
  'yaounde-7': { lat: '3.7950', lng: '11.4700' }
};

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Branche l'aperçu d'un champ <input type="file"> de type photo, sur le
// modèle utilisé pour la photo d'un élément (voir formulaire.html).
function wirePhotoPreview({ inputId, previewId, previewImgId, placeholderId, removeId }) {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  const previewImg = document.getElementById(previewImgId);
  const placeholder = document.getElementById(placeholderId);
  const removeBtn = document.getElementById(removeId);
  if (!input) return;

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      previewImg.src = reader.result;
      preview.hidden = false;
      placeholder.hidden = true;
    };
    reader.readAsDataURL(file);
  });

  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      input.value = '';
      preview.hidden = true;
      placeholder.hidden = false;
    });
  }
}

/* ---------- PAGE DE CONNEXION ---------- */

const loginForm = document.getElementById('login-form');

if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const errorMsg = document.getElementById('error-msg');
    const btn = document.getElementById('login-btn');

    if (!username || !password) {
      errorMsg.textContent = 'Veuillez renseigner votre identifiant et votre mot de passe.';
      errorMsg.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Connexion…';
    errorMsg.hidden = true;

    try {
      const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      setToken(data.token);
      window.location.href = 'formulaire.html';
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.hidden = false;
      btn.disabled = false;
      btn.textContent = 'Se connecter';
    }
  });
}

/* ---------- FORMULAIRE DE RECENSEMENT ---------- */

const censusForm = document.getElementById('census-form');

if (censusForm) {
  wireLogout();
  requireSession(document.getElementById('agent-tag')).then((me) => {
    const agentField = document.getElementById('agent');
    if (me && agentField && !agentField.value) agentField.value = me.displayName || me.username;
  });

  const typeSelect = document.getElementById('typeElement');
  const conditionalBlocks = document.querySelectorAll('.conditional-fields');
  const typeCards = document.querySelectorAll('.element-type-card');
  const typeElementError = document.getElementById('type-element-error');

  function updateConditionalFields() {
    const value = typeSelect.value;
    let openBlock = null;
    conditionalBlocks.forEach((block) => {
      const types = block.dataset.for.split(' ');
      const isOpen = types.includes(value);
      block.classList.toggle('is-open', isOpen);
      if (isOpen) openBlock = block;
    });
    return openBlock;
  }

  // Grille de cartes cliquables pour choisir le type d'élément : au clic,
  // la carte est marquée active et la fiche de renseignement correspondante
  // (champs spécifiques au type) se déroule automatiquement en dessous.
  typeCards.forEach((card) => {
    card.addEventListener('click', () => {
      const type = card.dataset.type;
      typeSelect.value = type;

      typeCards.forEach((c) => c.classList.toggle('is-active', c === card));
      if (typeElementError) typeElementError.hidden = true;

      const openBlock = updateConditionalFields();
      if (openBlock) {
        // Laisse le temps au déroulé de démarrer avant de faire défiler la page.
        setTimeout(() => {
          openBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 80);
      }
    });
  });

  updateConditionalFields();

  // Remplissage automatique des coordonnées GPS selon la zone choisie.
  // Ne remplace jamais une valeur saisie manuellement par l'agent.
  const zoneSelect = document.getElementById('zone');
  const latField = document.getElementById('lat');
  const lngField = document.getElementById('lng');
  const gpsAutoHint = document.getElementById('gps-auto-hint');
  let gpsAutoFilled = false;

  zoneSelect.addEventListener('change', () => {
    const coords = ZONE_COORDS[zoneSelect.value];
    if (!coords) {
      gpsAutoHint.hidden = true;
      return;
    }
    if (!latField.value.trim() || gpsAutoFilled) {
      latField.value = coords.lat;
      lngField.value = coords.lng;
      gpsAutoFilled = true;
      gpsAutoHint.hidden = false;
    }
  });

  [latField, lngField].forEach((field) => {
    field.addEventListener('input', () => {
      // Dès que l'agent modifie la valeur à la main, on arrête de l'écraser.
      gpsAutoFilled = false;
      gpsAutoHint.hidden = true;
    });
  });

  // Affichage du champ "description du problème" si un problème critique est signalé.
  const etatCritiqueSelect = document.getElementById('etatCritique');
  const problemeField = document.getElementById('probleme-field');

  function updateProblemeField() {
    problemeField.hidden = etatCritiqueSelect.value !== 'oui';
  }

  etatCritiqueSelect.addEventListener('change', updateProblemeField);
  updateProblemeField();

  // Aperçu du schéma départ / arrivée
  const depart = document.getElementById('axeDepart');
  const arrivee = document.getElementById('axeArrivee');
  const depPreview = document.getElementById('axe-dep-preview');
  const arrPreview = document.getElementById('axe-arr-preview');

  depart.addEventListener('input', () => { depPreview.textContent = depart.value.trim() || 'Départ'; });
  arrivee.addEventListener('input', () => { arrPreview.textContent = arrivee.value.trim() || 'Arrivée'; });

  // Bouton Google Earth
  document.getElementById('earth-btn').addEventListener('click', () => {
    const lat = document.getElementById('lat').value.trim();
    const lng = document.getElementById('lng').value.trim();
    const url = googleEarthUrl(lat, lng);
    if (!url) {
      alert('Veuillez renseigner une latitude et une longitude valides.');
      return;
    }
    window.open(url, '_blank');
  });

  // Aperçu de la photo sélectionnée
  const photoInput = document.getElementById('photo');
  const photoPreview = document.getElementById('photo-preview');
  const photoPreviewImg = document.getElementById('photo-preview-img');
  const photoPlaceholder = document.getElementById('photo-placeholder');

  photoInput.addEventListener('change', () => {
    const file = photoInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      photoPreviewImg.src = reader.result;
      photoPreview.hidden = false;
      photoPlaceholder.hidden = true;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('photo-remove').addEventListener('click', () => {
    photoInput.value = '';
    photoPreview.hidden = true;
    photoPlaceholder.hidden = false;
  });

  // Soumission (multipart pour inclure la photo)
  censusForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const successMsg = document.getElementById('success-msg');
    const errorMsg = document.getElementById('form-error');
    const submitBtn = document.getElementById('submit-btn');

    successMsg.hidden = true;
    errorMsg.hidden = true;

    if (!typeSelect.value) {
      if (typeElementError) {
        typeElementError.hidden = false;
        document.getElementById('element-type-grid').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    const formData = new FormData(censusForm);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Enregistrement…';

    try {
      await apiMultipart('/api/elements', formData);
      successMsg.hidden = false;
      successMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      censusForm.reset();
      typeCards.forEach((c) => c.classList.remove('is-active'));
      updateConditionalFields();
      updateProblemeField();
      gpsAutoFilled = false;
      gpsAutoHint.hidden = true;
      depPreview.textContent = 'Départ';
      arrPreview.textContent = 'Arrivée';
      photoPreview.hidden = true;
      photoPlaceholder.hidden = false;
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enregistrer la fiche';
    }
  });

  document.getElementById('reset-btn').addEventListener('click', () => {
    censusForm.reset();
    typeCards.forEach((c) => c.classList.remove('is-active'));
    updateConditionalFields();
    updateProblemeField();
    gpsAutoFilled = false;
    gpsAutoHint.hidden = true;
    depPreview.textContent = 'Départ';
    arrPreview.textContent = 'Arrivée';
    photoPreview.hidden = true;
    photoPlaceholder.hidden = false;
    document.getElementById('success-msg').hidden = true;
    document.getElementById('form-error').hidden = true;
  });
}

/* ---------- REGISTRE ---------- */

const tableBody = document.getElementById('table-body');

if (tableBody) {
  wireLogout();

  const filterZone = document.getElementById('filter-zone');
  const filterType = document.getElementById('filter-type');
  const filterOperateur = document.getElementById('filter-operateur');
  const filterCapacite = document.getElementById('filter-capacite');

  // Les liens d'export pointent vers l'API (backend), qui peut être sur une
  // autre origine que le frontend.
  const exportCsvLink = document.getElementById('export-csv-link');
  const exportXlsxLink = document.getElementById('export-xlsx-link');
  const exportPdfLink = document.getElementById('export-pdf-link');
  if (exportCsvLink) exportCsvLink.href = apiUrl('/api/export/csv');
  if (exportXlsxLink) exportXlsxLink.href = apiUrl('/api/export/xlsx');
  if (exportPdfLink) exportPdfLink.href = apiUrl('/api/export/pdf');

  async function loadElements() {
    tableBody.innerHTML = '<tr><td colspan="8" class="table-empty">Chargement…</td></tr>';
    const params = new URLSearchParams();
    if (filterZone.value) params.set('zone', filterZone.value);
    if (filterType.value) params.set('type', filterType.value);
    if (filterOperateur.value) params.set('operateur', filterOperateur.value);
    if (filterCapacite.value) params.set('fatCapacite', filterCapacite.value);

    try {
      const elements = await api('/api/elements?' + params.toString());
      renderTable(elements);
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="8" class="table-empty">${err.message}</td></tr>`;
    }
  }

  function renderTable(elements) {
    if (elements.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="10" class="table-empty">Aucun élément enregistré pour ces filtres.</td></tr>';
      return;
    }

    tableBody.innerHTML = elements.map((el) => {
      const earthUrl = googleEarthUrl(el.lat, el.lng);
      const critique = el.etatCritique === 'oui';
      return `
      <tr data-id="${el.id}">
        <td>${el.photoUrl ? `<img class="thumb" src="${el.photoUrl.startsWith('http') ? el.photoUrl : API_BASE + el.photoUrl}" alt="Photo de ${escapeHtml(el.identifiant || '')}">` : '<span class="thumb-empty">—</span>'}</td>
        <td>${escapeHtml(ZONE_LABELS[el.zone] || el.zone || '—')}</td>
        <td><span class="tag">${escapeHtml(TYPE_LABELS[el.typeElement] || el.typeElement || '—')}</span></td>
        <td class="mono">${escapeHtml(el.identifiant || '—')}</td>
        <td>${escapeHtml(el.axeDepart || '—')} → ${escapeHtml(el.axeArrivee || '—')}</td>
        <td><span class="tag ${el.statut === 'service' ? 'status-service' : ''} ${el.statut === 'hors-service' ? 'status-hors-service' : ''}">${escapeHtml(STATUT_LABELS[el.statut] || el.statut || '—')}</span></td>
        <td><span class="tag ${critique ? 'status-hors-service' : 'status-service'}" title="${escapeHtml(el.problemeDescription || '')}">${critique ? 'Critique' : 'OK'}</span></td>
        <td>${escapeHtml(el.operateur || '—')}</td>
        <td>${escapeHtml(el.dateReleve || '—')}</td>
        <td class="row-actions">
          ${earthUrl ? `<a class="icon-btn" href="${earthUrl}" target="_blank" rel="noopener">🌍 Earth</a>` : ''}
          <a class="icon-btn" href="${apiUrl('/api/export/pdf/' + el.id)}">Fiche PDF</a>
          ${currentUser && currentUser.role === 'admin' ? '<button class="icon-btn delete-btn" type="button">Supprimer</button>' : ''}
        </td>
      </tr>
    `;
    }).join('');

    tableBody.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        if (!confirm('Supprimer définitivement cet élément ?')) return;
        try {
          await api(`/api/elements/${id}`, { method: 'DELETE' });
          row.remove();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  filterZone.addEventListener('change', loadElements);
  filterType.addEventListener('change', loadElements);
  filterOperateur.addEventListener('change', loadElements);
  filterCapacite.addEventListener('change', loadElements);
  requireSession(document.getElementById('agent-tag')).then(loadElements);
}

/* ---------- TABLEAU DE BORD ---------- */

const statCardsEl = document.getElementById('stat-cards');

if (statCardsEl) {
  wireLogout();
  requireSession(document.getElementById('agent-tag'));

  function renderBarChart(container, dataObj, labels) {
    const entries = Object.entries(dataObj).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      container.innerHTML = '<p class="table-empty">Aucune donnée pour le moment.</p>';
      return;
    }
    const max = Math.max(...entries.map(([, v]) => v));
    container.innerHTML = entries.map(([key, value]) => {
      const pct = max > 0 ? Math.round((value / max) * 100) : 0;
      const label = labels[key] || key;
      return `
        <div class="bar-row">
          <span class="bar-label">${escapeHtml(label)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          <span class="bar-value">${value}</span>
        </div>
      `;
    }).join('');
  }

  async function loadStats() {
    try {
      const stats = await api('/api/stats');
      document.getElementById('stat-total').textContent = stats.total;
      document.getElementById('stat-service').textContent = stats.enService;
      document.getElementById('stat-alertes').textContent = stats.alertes;
      document.getElementById('stat-critiques').textContent = stats.critiques;
      document.getElementById('stat-agents').textContent = stats.utilisateurs;

      renderBarChart(document.getElementById('chart-type'), stats.byType, TYPE_LABELS);
      renderBarChart(document.getElementById('chart-zone'), stats.byZone, ZONE_LABELS);

      const typeDetailBody = document.getElementById('type-detail-body');
      const typeEntries = Object.entries(stats.byType).sort((a, b) => b[1] - a[1]);
      if (typeEntries.length === 0) {
        typeDetailBody.innerHTML = '<tr><td colspan="3" class="table-empty">Aucune donnée pour le moment.</td></tr>';
      } else {
        typeDetailBody.innerHTML = typeEntries.map(([type, count]) => {
          const critiqueCount = stats.byTypeCritique[type] || 0;
          return `
            <tr>
              <td>${escapeHtml(TYPE_LABELS[type] || type)}</td>
              <td>${count}</td>
              <td>${critiqueCount > 0 ? `<span class="tag status-hors-service">${critiqueCount}</span>` : '0'}</td>
            </tr>
          `;
        }).join('');
      }

      const recentBody = document.getElementById('recent-body');
      if (stats.recent.length === 0) {
        recentBody.innerHTML = '<tr><td colspan="5" class="table-empty">Aucun élément enregistré pour le moment.</td></tr>';
      } else {
        recentBody.innerHTML = stats.recent.map((el) => `
          <tr>
            <td>${escapeHtml(ZONE_LABELS[el.zone] || el.zone || '—')}</td>
            <td><span class="tag">${escapeHtml(TYPE_LABELS[el.typeElement] || el.typeElement || '—')}</span></td>
            <td class="mono">${escapeHtml(el.identifiant || '—')}</td>
            <td>${new Date(el.createdAt).toLocaleString('fr-FR')}</td>
            <td class="row-actions"><a class="icon-btn" href="${apiUrl('/api/export/pdf/' + el.id)}">Fiche PDF</a></td>
          </tr>
        `).join('');
      }
    } catch (err) {
      statCardsEl.innerHTML = `<p class="table-empty">${err.message}</p>`;
    }
  }

  loadStats();
}

/* ---------- FICHES DE COLLECTE OLT-FDT / FDT42-FAT ---------- */

const FICHE_TYPE_LABELS = { 'olt-fdt': 'OLT-FDT', 'fdt42-fat': 'FDT-FAT' };

// Code couleur standard des torons / brins de fibre optique.
const COULEURS_FO = ['Bleu', 'Orange', 'Vert', 'Marron', 'Gris', 'Blanc', 'Rouge', 'Noir', 'Jaune', 'Violet', 'Rose', 'Turquoise'];

const OLT_FDT_COLUMNS = [
  { key: 'puissanceEmiseOLT', label: 'Puiss. émise OLT (db)' },
  { key: 'nomSpliterFDT', label: 'Nom Spliter FDT' },
  { key: 'puissanceRecueFDT', label: 'Puiss. reçue FDT (db)' },
  { key: 'evenements', label: 'Évènements' },
  { key: 'distance', label: 'Distance (m)' },
  { key: 'pertes', label: 'Pertes (db)' },
  { key: 'pertesTotales', label: 'Pertes totales (db)' },
  { key: 'observations', label: 'Observations' },
  { key: 'gpon', label: 'GPON' }
];

const FDT42_FAT_COLUMNS = [
  { key: 'typeCable', label: 'Type de câble / regroupement' },
  { key: 'torons', label: 'Torons' },
  { key: 'brinsFO', label: 'Brins FO' },
  { key: 'nomenclatureFAT', label: 'Nomenclature FAT' },
  { key: 'nomSpliterFAT', label: 'Nom Spliter FAT' },
  { key: 'nomSpliterFATFDT', label: 'Nom Spliter FDT' },
  { key: 'gpon', label: 'GPON' },
  { key: 'puissanceRecueGPON', label: 'Puiss. reçue GPON' },
  { key: 'lieuDit', label: 'Lieu-dit' },
  { key: 'puissanceEmiseFDT', label: 'Puiss. émise FDT (-db)' },
  { key: 'puissanceRecueFAT', label: 'Puiss. reçue FAT (-db)' },
  { key: 'distanceFDTFAT', label: 'Distance FDT-FAT (m)' },
  { key: 'evenements', label: 'Évènements' },
  { key: 'distance', label: 'Distance (m)' },
  { key: 'pertes', label: 'Pertes (db)' },
  { key: 'pertesTotale', label: 'Pertes totale (db)' },
  { key: 'observations', label: 'Observations' }
];

/* ----- Liste des fiches (fiches.html) ----- */

const fichesTableBody = document.getElementById('fiches-table-body');

if (fichesTableBody) {
  wireLogout();

  const filterFicheType = document.getElementById('filter-fiche-type');
  const filterFicheCentre = document.getElementById('filter-fiche-centre');
  const filterFicheCapacite = document.getElementById('filter-fiche-capacite');

  async function loadFiches() {
    fichesTableBody.innerHTML = '<tr><td colspan="8" class="table-empty">Chargement…</td></tr>';
    try {
      const params = new URLSearchParams();
      if (filterFicheType.value) params.set('type', filterFicheType.value);
      if (filterFicheCentre.value.trim()) params.set('centre', filterFicheCentre.value.trim());
      if (filterFicheCapacite.value) params.set('capacite', filterFicheCapacite.value);
      const fiches = await api('/api/fiches?' + params.toString());
      renderFiches(fiches);
    } catch (err) {
      fichesTableBody.innerHTML = `<tr><td colspan="8" class="table-empty">${err.message}</td></tr>`;
    }
  }

  function renderFiches(fiches) {
    if (fiches.length === 0) {
      fichesTableBody.innerHTML = '<tr><td colspan="8" class="table-empty">Aucune fiche enregistrée pour le moment.</td></tr>';
      return;
    }

    fichesTableBody.innerHTML = fiches.map((f) => {
      const e = f.entete || {};
      const artere = f.type === 'olt-fdt' ? (e.artereTransport || '—') : (e.artereDistribution || '—');
      return `
      <tr data-id="${f.id}">
        <td><span class="tag">${escapeHtml(FICHE_TYPE_LABELS[f.type] || f.type)}</span></td>
        <td>${escapeHtml(e.centre || '—')}</td>
        <td class="mono">${escapeHtml(e.identificationFDT || '—')}</td>
        <td>${escapeHtml(artere)}</td>
        <td>${escapeHtml(e.capacite || '—')}</td>
        <td>${escapeHtml(e.datePeriode || '—')}</td>
        <td>${(f.lignes || []).length}</td>
        <td class="row-actions">
          <a class="icon-btn" href="fiche-formulaire.html?id=${f.id}">Modifier</a>
          <a class="icon-btn" href="${apiUrl('/api/export/fiche/' + f.id + '/xlsx')}">Exporter Excel</a>
          ${currentUser && currentUser.role === 'admin' ? '<button class="icon-btn delete-btn" type="button">Supprimer</button>' : ''}
        </td>
      </tr>
    `;
    }).join('');

    fichesTableBody.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        if (!confirm('Supprimer définitivement cette fiche ?')) return;
        try {
          await api(`/api/fiches/${id}`, { method: 'DELETE' });
          row.remove();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  filterFicheType.addEventListener('change', loadFiches);
  filterFicheCapacite.addEventListener('change', loadFiches);
  let ficheCentreDebounce;
  filterFicheCentre.addEventListener('input', () => {
    clearTimeout(ficheCentreDebounce);
    ficheCentreDebounce = setTimeout(loadFiches, 300);
  });
  requireSession(document.getElementById('agent-tag')).then(loadFiches);
}

/* ----- Formulaire de fiche (fiche-formulaire.html) ----- */

const ficheForm = document.getElementById('fiche-form');

if (ficheForm) {
  wireLogout();
  requireSession(document.getElementById('agent-tag'));

  const ficheId = new URLSearchParams(window.location.search).get('id');
  const typeSelect = document.getElementById('fiche-type');
  const enteteSections = document.querySelectorAll('[data-entete]');
  const nombreToronsSelect = document.getElementById('nombre-torons');
  const tableHead = document.getElementById('fiche-table-head');
  const tableBody = document.getElementById('fiche-table-body');
  const fdt42Actions = document.getElementById('fdt42-fat-actions');
  const addRowBtn = document.getElementById('add-row-btn');
  const ficheTitle = document.getElementById('fiche-title');
  const errorMsg = document.getElementById('form-error');
  const successMsg = document.getElementById('success-msg');
  const submitBtn = document.getElementById('submit-fiche-btn');

  function showEnteteSection(type) {
    enteteSections.forEach((section) => {
      section.hidden = section.dataset.entete !== type;
    });
    fdt42Actions.hidden = type !== 'fdt42-fat';
    ficheTitle.textContent = type === 'olt-fdt'
      ? 'Fiche de collecte OLT → FDT'
      : 'Fiche de collecte FDT → FAT';
  }

  function fieldSuffix(type) {
    return type === 'olt-fdt' ? '1' : '2';
  }

  function renderOltFdtTable(nombreTorons, lignesExistantes) {
    tableHead.innerHTML = `<tr><th>Torons</th><th>Brins FO</th>${OLT_FDT_COLUMNS.map((c) => `<th>${c.label}</th>`).join('')}</tr>`;

    const rows = [];
    for (let t = 0; t < nombreTorons; t++) {
      COULEURS_FO.forEach((brin) => {
        const toron = COULEURS_FO[t % COULEURS_FO.length];
        const existante = (lignesExistantes || []).find((l) => l.torons === toron && l.brinsFO === brin);
        rows.push({ torons: toron, brinsFO: brin, ...(existante || {}) });
      });
    }

    tableBody.innerHTML = rows.map((row) => `
      <tr data-torons="${escapeHtml(row.torons)}" data-brins="${escapeHtml(row.brinsFO)}">
        <td class="mono">${escapeHtml(row.torons)}</td>
        <td class="mono">${escapeHtml(row.brinsFO)}</td>
        ${OLT_FDT_COLUMNS.map((c) => `<td><input type="text" data-key="${c.key}" value="${escapeHtml(row[c.key] ?? (c.key === 'gpon' ? 'Libre' : ''))}"></td>`).join('')}
      </tr>
    `).join('');
  }

  function fdt42RowHtml(row) {
    row = row || {};
    return `
      <tr>
        ${FDT42_FAT_COLUMNS.map((c) => `<td><input type="text" data-key="${c.key}" value="${escapeHtml(row[c.key] ?? '')}"></td>`).join('')}
        <td><button type="button" class="icon-btn delete-btn">Supprimer</button></td>
      </tr>
    `;
  }

  function renderFdt42FatTable(lignesExistantes) {
    tableHead.innerHTML = `<tr>${FDT42_FAT_COLUMNS.map((c) => `<th>${c.label}</th>`).join('')}<th></th></tr>`;
    const lignes = (lignesExistantes && lignesExistantes.length) ? lignesExistantes : [{}];
    tableBody.innerHTML = lignes.map(fdt42RowHtml).join('');
    wireFdt42DeleteButtons();
  }

  function wireFdt42DeleteButtons() {
    tableBody.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (tableBody.querySelectorAll('tr').length <= 1) {
          btn.closest('tr').querySelectorAll('input').forEach((i) => { i.value = ''; });
          return;
        }
        btn.closest('tr').remove();
      });
    });
  }

  addRowBtn.addEventListener('click', () => {
    tableBody.insertAdjacentHTML('beforeend', fdt42RowHtml({}));
    wireFdt42DeleteButtons();
  });

  function renderTableForCurrentType(lignesExistantes) {
    if (typeSelect.value === 'olt-fdt') {
      renderOltFdtTable(parseInt(nombreToronsSelect.value, 10), lignesExistantes);
    } else {
      renderFdt42FatTable(lignesExistantes);
    }
  }

  typeSelect.addEventListener('change', () => {
    showEnteteSection(typeSelect.value);
    renderTableForCurrentType(null);
  });
  nombreToronsSelect.addEventListener('change', () => {
    if (typeSelect.value !== 'olt-fdt') return;
    const currentLignes = collectLignes();
    renderOltFdtTable(parseInt(nombreToronsSelect.value, 10), currentLignes);
  });

  function collectLignes() {
    return [...tableBody.querySelectorAll('tr')].map((row) => {
      const ligne = {};
      if (row.dataset.torons) ligne.torons = row.dataset.torons;
      if (row.dataset.brins) ligne.brinsFO = row.dataset.brins;
      row.querySelectorAll('input[data-key]').forEach((input) => {
        ligne[input.dataset.key] = input.value.trim();
      });
      return ligne;
    });
  }

  function collectEntete() {
    const type = typeSelect.value;
    const s = fieldSuffix(type);
    const entete = {
      centre: document.getElementById(`e-centre-${s}`).value.trim(),
      cable: document.getElementById(`e-cable-${s}`).value.trim(),
      capacite: document.getElementById(`e-capacite-${s}`).value.trim(),
      identificationFDT: document.getElementById(`e-identificationFDT-${s}`).value.trim(),
      datePeriode: document.getElementById(`e-datePeriode-${s}`).value
    };
    if (type === 'olt-fdt') {
      entete.artereTransport = document.getElementById('e-artereTransport').value.trim();
      entete.nomArtere = document.getElementById('e-nomArtere').value.trim();
      entete.longueurArtere = document.getElementById('e-longueurArtere').value.trim();
    } else {
      entete.artereDistribution = document.getElementById('e-artereDistribution').value.trim();
    }
    return entete;
  }

  function fillEntete(type, entete) {
    const s = fieldSuffix(type);
    document.getElementById(`e-centre-${s}`).value = entete.centre || '';
    document.getElementById(`e-cable-${s}`).value = entete.cable || '';
    document.getElementById(`e-capacite-${s}`).value = entete.capacite || '';
    document.getElementById(`e-identificationFDT-${s}`).value = entete.identificationFDT || '';
    document.getElementById(`e-datePeriode-${s}`).value = entete.datePeriode || '';
    if (type === 'olt-fdt') {
      document.getElementById('e-artereTransport').value = entete.artereTransport || '';
      document.getElementById('e-nomArtere').value = entete.nomArtere || '';
      document.getElementById('e-longueurArtere').value = entete.longueurArtere || '';
    } else {
      document.getElementById('e-artereDistribution').value = entete.artereDistribution || '';
    }
  }

  function nombreToronsDepuisLignes(lignes) {
    const distincts = new Set((lignes || []).map((l) => l.torons).filter(Boolean));
    const n = distincts.size || 4;
    const options = [1, 2, 4, 6, 8, 10, 12];
    return options.reduce((prev, cur) => (Math.abs(cur - n) < Math.abs(prev - n) ? cur : prev), 4);
  }

  // Initialisation : nouvelle fiche ou édition d'une fiche existante.
  showEnteteSection(typeSelect.value);
  renderTableForCurrentType(null);

  if (ficheId) {
    ficheTitle.textContent = 'Chargement de la fiche…';
    api(`/api/fiches/${ficheId}`).then((fiche) => {
      typeSelect.value = fiche.type;
      showEnteteSection(fiche.type);
      fillEntete(fiche.type, fiche.entete || {});
      if (fiche.type === 'olt-fdt') {
        const n = nombreToronsDepuisLignes(fiche.lignes);
        nombreToronsSelect.value = String(n);
        renderOltFdtTable(n, fiche.lignes);
      } else {
        renderFdt42FatTable(fiche.lignes);
      }
    }).catch((err) => {
      errorMsg.textContent = err.message;
      errorMsg.hidden = false;
    });
  }

  ficheForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMsg.hidden = true;
    successMsg.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enregistrement…';

    try {
      const payload = {
        type: typeSelect.value,
        entete: collectEntete(),
        lignes: collectLignes()
      };
      if (ficheId) {
        await api(`/api/fiches/${ficheId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await api('/api/fiches', { method: 'POST', body: JSON.stringify(payload) });
      }
      successMsg.hidden = false;
      setTimeout(() => { window.location.href = 'fiches.html'; }, 700);
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enregistrer la fiche';
    }
  });
}

/* ---------- GESTION DES UTILISATEURS (ADMIN) ---------- */

const usersTableBody = document.getElementById('users-table-body');

if (usersTableBody) {
  wireLogout();

  const ROLE_LABELS = { admin: 'Administrateur', agent: 'Technicien' };

  requireSession(document.getElementById('agent-tag')).then((session) => {
    if (!session) return;
    if (session.role !== 'admin') {
      document.getElementById('access-denied').hidden = false;
      document.getElementById('users-card').hidden = true;
      const createCard = document.getElementById('create-user-card');
      if (createCard) createCard.hidden = true;
      return;
    }
    loadUsers(session.username);
    // Rafraîchit le statut "en ligne" toutes les 30s pendant que la page reste ouverte.
    setInterval(() => loadUsers(session.username), 30000);
  });

  wirePhotoPreview({
    inputId: 'new-photo',
    previewId: 'new-photo-preview',
    previewImgId: 'new-photo-preview-img',
    placeholderId: 'new-photo-placeholder',
    removeId: 'new-photo-remove'
  });

  // Création d'un compte technicien : réservée à l'administrateur.
  const createUserForm = document.getElementById('create-user-form');
  if (createUserForm) {
    createUserForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const displayName = document.getElementById('new-displayName').value.trim();
      const matricule = document.getElementById('new-matricule').value.trim();
      const poste = document.getElementById('new-poste').value.trim();
      const service = document.getElementById('new-service').value.trim();
      const username = document.getElementById('new-username').value.trim();
      const password = document.getElementById('new-password').value;
      const role = document.getElementById('new-role').value;
      const photoFile = document.getElementById('new-photo').files[0];
      const errorMsg = document.getElementById('create-user-error');
      const successMsg = document.getElementById('create-user-success');
      const btn = document.getElementById('create-user-btn');

      errorMsg.hidden = true;
      successMsg.hidden = true;

      if (!username || !password) {
        errorMsg.textContent = 'Identifiant et mot de passe requis.';
        errorMsg.hidden = false;
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Création…';

      try {
        const formData = new FormData();
        formData.append('username', username);
        formData.append('password', password);
        formData.append('displayName', displayName);
        formData.append('role', role);
        formData.append('matricule', matricule);
        formData.append('poste', poste);
        formData.append('service', service);
        if (photoFile) formData.append('photo', photoFile);

        await apiMultipart('/api/users', formData, 'POST');
        successMsg.textContent = 'Compte créé avec succès.';
        successMsg.hidden = false;
        createUserForm.reset();
        document.getElementById('new-photo-preview').hidden = true;
        document.getElementById('new-photo-placeholder').hidden = false;
        loadUsers(currentUser?.username);
      } catch (err) {
        errorMsg.textContent = err.message;
        errorMsg.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Créer le compte';
      }
    });
  }

  async function loadUsers(currentUsername) {
    try {
      const users = await api('/api/users');
      renderUsers(users, currentUsername);
      const summary = document.getElementById('online-summary');
      if (summary) {
        const onlineCount = users.filter((u) => u.online).length;
        summary.textContent = `🟢 ${onlineCount} sur ${users.length} utilisateur${users.length > 1 ? 's' : ''} actuellement en ligne`;
      }
    } catch (err) {
      usersTableBody.innerHTML = `<tr><td colspan="9" class="table-empty">${err.message}</td></tr>`;
    }
  }

  function avatarCellHtml(u) {
    if (u.photoUrl) {
      return `<img class="avatar-thumb" src="${apiUrl(u.photoUrl)}" alt="Photo de ${escapeHtml(u.displayName || u.username)}">`;
    }
    return `<span class="avatar-thumb-fallback">👤</span>`;
  }

  function statusCellHtml(u) {
    if (u.online) {
      return `<span class="status-dot status-dot-online" title="En ligne"></span> En ligne`;
    }
    if (u.lastSeenAt) {
      return `<span class="status-dot status-dot-offline" title="Hors ligne"></span> Vu ${formatRelativeTime(u.lastSeenAt)}`;
    }
    return `<span class="status-dot status-dot-offline" title="Hors ligne"></span> Jamais connecté`;
  }

  function formatRelativeTime(timestamp) {
    const diffMs = Date.now() - timestamp;
    const diffMin = Math.round(diffMs / 60000);
    if (diffMin < 1) return "à l'instant";
    if (diffMin < 60) return `il y a ${diffMin} min`;
    const diffH = Math.round(diffMin / 60);
    if (diffH < 24) return `il y a ${diffH} h`;
    const diffJ = Math.round(diffH / 24);
    return `il y a ${diffJ} j`;
  }

  function locationCellHtml(u) {
    const loc = u.location;
    if (!loc) return '<span class="link-muted">Non partagée</span>';
    const mapsUrl = `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
    const ageLabel = loc.updatedAt ? formatRelativeTime(loc.updatedAt) : '';
    return `<a href="${mapsUrl}" target="_blank" rel="noopener" class="link-muted">📍 Voir sur la carte</a>${ageLabel ? ` <span class="table-subtext">(${ageLabel})</span>` : ''}`;
  }

  function renderUsers(users, currentUsername) {
    if (users.length === 0) {
      usersTableBody.innerHTML = '<tr><td colspan="9" class="table-empty">Aucun utilisateur.</td></tr>';
      return;
    }

    usersTableBody.innerHTML = users.map((u) => `
      <tr data-id="${u.id}">
        <td>${avatarCellHtml(u)}</td>
        <td>${escapeHtml(u.displayName || u.username)}</td>
        <td class="mono">${escapeHtml(u.matricule || '—')}</td>
        <td>${escapeHtml(u.poste || '—')}</td>
        <td class="mono">${escapeHtml(u.username)}</td>
        <td><span class="tag ${u.role === 'admin' ? 'status-service' : ''}">${escapeHtml(ROLE_LABELS[u.role] || u.role)}</span></td>
        <td class="status-cell">${statusCellHtml(u)}</td>
        <td class="status-cell">${locationCellHtml(u)}</td>
        <td class="row-actions">
          ${u.username === currentUsername ? '<span class="link-muted">Votre compte</span>' : `
            <button class="icon-btn edit-btn" type="button">Modifier</button>
            <button class="icon-btn role-btn" type="button" data-role="${u.role === 'admin' ? 'agent' : 'admin'}">
              ${u.role === 'admin' ? 'Rétrograder en technicien' : 'Promouvoir admin'}
            </button>
            <button class="icon-btn delete-btn" type="button">Supprimer</button>
          `}
        </td>
      </tr>
    `).join('');

    usersTableBody.querySelectorAll('.edit-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        const currentName = row.children[1].textContent.trim();
        const currentMatricule = row.children[2].textContent.trim();
        const currentPoste = row.children[3].textContent.trim();

        const displayName = prompt('Nom complet :', currentName);
        if (displayName === null) return;

        const matricule = prompt('Matricule :', currentMatricule === '—' ? '' : currentMatricule);
        if (matricule === null) return;

        const poste = prompt('Poste :', currentPoste === '—' ? '' : currentPoste);
        if (poste === null) return;

        const service = prompt('Service / Direction (laisser vide pour ne pas changer) :', '');
        if (service === null) return;

        const password = prompt('Nouveau mot de passe (laisser vide pour ne pas le changer) :', '');
        if (password === null) return;
        if (password && password.length < 6) {
          alert('Le mot de passe doit contenir au moins 6 caractères.');
          return;
        }

        try {
          const formData = new FormData();
          formData.append('displayName', displayName);
          formData.append('matricule', matricule);
          formData.append('poste', poste);
          if (service) formData.append('service', service);
          if (password) formData.append('password', password);
          await apiMultipart(`/api/users/${id}`, formData, 'PUT');
          loadUsers(currentUsername);
        } catch (err) {
          alert(err.message);
        }
      });
    });

    usersTableBody.querySelectorAll('.role-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        const newRole = btn.dataset.role;
        try {
          await api(`/api/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role: newRole }) });
          location.reload();
        } catch (err) {
          alert(err.message);
        }
      });
    });

    usersTableBody.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row.dataset.id;
        if (!confirm('Supprimer définitivement ce compte ?')) return;
        try {
          await api(`/api/users/${id}`, { method: 'DELETE' });
          row.remove();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }
}

/* ---------- MON PROFIL ---------- */

const profileForm = document.getElementById('update-profile-form');

if (profileForm) {
  wireLogout();

  wirePhotoPreview({
    inputId: 'profile-photo',
    previewId: 'profile-photo-preview',
    previewImgId: 'profile-photo-preview-img',
    placeholderId: 'profile-photo-placeholder',
    removeId: 'profile-photo-remove'
  });

  const ROLE_LABELS = { admin: 'Administrateur', agent: 'Technicien' };

  requireSession(document.getElementById('agent-tag')).then((me) => {
    if (!me) return;
    fillProfile(me);
  });

  function fillProfile(me) {
    document.getElementById('profile-name').textContent = me.displayName || me.username;
    document.getElementById('profile-role').textContent = ROLE_LABELS[me.role] || me.role;
    document.getElementById('profile-matricule').textContent = me.matricule || '—';
    document.getElementById('profile-username').textContent = me.username;
    document.getElementById('profile-poste').textContent = me.poste || '—';
    document.getElementById('profile-service').textContent = me.service || '—';
    document.getElementById('profile-displayName').value = me.displayName || '';

    // Un technicien (rôle "agent") ne peut modifier que sa photo de profil ;
    // le nom affiché et le mot de passe restent gérés par l'administrateur.
    const isAdmin = me.role === 'admin';
    document.querySelectorAll('.admin-only-profile-field').forEach((el) => { el.hidden = !isAdmin; });
    const agentHint = document.getElementById('profile-agent-hint');
    if (agentHint) agentHint.hidden = isAdmin;

    const img = document.getElementById('profile-avatar-img');
    const fallback = document.getElementById('profile-avatar-fallback');
    if (me.photoUrl) {
      img.src = apiUrl(me.photoUrl);
      img.hidden = false;
      fallback.hidden = true;
    } else {
      img.hidden = true;
      fallback.hidden = false;
    }
  }

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('profile-error');
    const successMsg = document.getElementById('profile-success');
    const btn = document.getElementById('profile-submit-btn');
    const isAdmin = currentUser && currentUser.role === 'admin';
    const displayName = isAdmin ? document.getElementById('profile-displayName').value.trim() : '';
    const password = isAdmin ? document.getElementById('profile-password').value : '';
    const photoFile = document.getElementById('profile-photo').files[0];

    errorMsg.hidden = true;
    successMsg.hidden = true;

    if (isAdmin && password && password.length < 6) {
      errorMsg.textContent = 'Le mot de passe doit contenir au moins 6 caractères.';
      errorMsg.hidden = false;
      return;
    }

    if (!isAdmin && !photoFile) {
      errorMsg.textContent = 'Choisissez une photo à mettre à jour.';
      errorMsg.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Enregistrement…';

    try {
      const formData = new FormData();
      if (isAdmin) formData.append('displayName', displayName);
      if (isAdmin && password) formData.append('password', password);
      if (photoFile) formData.append('photo', photoFile);

      const updated = await apiMultipart('/api/auth/me', formData, 'PUT');
      currentUser = updated;
      fillProfile(updated);
      document.getElementById('profile-password').value = '';
      document.getElementById('profile-photo').value = '';
      successMsg.hidden = false;
    } catch (err) {
      errorMsg.textContent = err.message;
      errorMsg.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Enregistrer';
    }
  });
}
