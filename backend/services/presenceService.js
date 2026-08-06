// Suivi en mémoire de la dernière activité de chaque utilisateur, pour
// afficher qui est actuellement "en ligne". Volontairement simple (pas de
// base de données ni de websocket) : chaque requête authentifiée "touche"
// la présence de l'utilisateur, et le frontend envoie en plus un petit
// signal (heartbeat) toutes les 60s tant qu'une page reste ouverte.
//
// Limite connue : ce suivi est en mémoire du process. Si l'API tourne sur
// plusieurs instances (scaling horizontal), chaque instance a sa propre vue.
// Largement suffisant pour une petite équipe sur une seule instance (Render).

const lastSeenByUserId = new Map();
// Dernière position GPS connue de chaque utilisateur (partagée volontairement
// par son navigateur), pour que l'administrateur puisse localiser les
// techniciens actuellement sur le terrain.
const locationByUserId = new Map();

// Un utilisateur est considéré "en ligne" s'il a été vu il y a moins de 2 min.
const ONLINE_THRESHOLD_MS = 2 * 60 * 1000;

function touch(userId) {
  if (userId) lastSeenByUserId.set(userId, Date.now());
}

function getLastSeen(userId) {
  return lastSeenByUserId.get(userId) || null;
}

function isOnline(userId) {
  const ts = lastSeenByUserId.get(userId);
  return !!ts && Date.now() - ts < ONLINE_THRESHOLD_MS;
}

function setLocation(userId, { latitude, longitude, accuracy }) {
  if (!userId || typeof latitude !== 'number' || typeof longitude !== 'number') return;
  locationByUserId.set(userId, { latitude, longitude, accuracy: accuracy ?? null, updatedAt: Date.now() });
}

function getLocation(userId) {
  return locationByUserId.get(userId) || null;
}

module.exports = { touch, getLastSeen, isOnline, setLocation, getLocation, ONLINE_THRESHOLD_MS };
