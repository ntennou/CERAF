require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { ensureDB } = require('./db');
const authRoutes = require('./routes/auth');
const elementsRoutes = require('./routes/elements');
const fichesRoutes = require('./routes/fiches');
const exportRoutes = require('./routes/export');
const statsRoutes = require('./routes/stats');
const usersRoutes = require('./routes/users');

ensureDB();

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();

// Nécessaire derrière le reverse proxy de Render (utile même sans cookies).
app.set('trust proxy', 1);

// Origine(s) autorisée(s) pour le frontend (séparé du backend).
// En prod, définir FRONTEND_ORIGIN (une seule URL) ou FRONTEND_ORIGINS (liste séparée par des virgules).
const frontendOrigins = (process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:5500')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: frontendOrigins,
    credentials: true // nécessaire pour que le cookie de session soit envoyé/reçu cross-origin
  })
);

app.use(express.json());

// Authentification par token JWT (Authorization: Bearer <token>), stateless :
// plus de cookie de session, donc plus de souci de cookies cross-site/tiers
// entre le frontend et le backend (deux domaines différents sur Render).
app.use('/api/auth', authRoutes);
app.use('/api/elements', elementsRoutes);
app.use('/api/fiches', fichesRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', usersRoutes);

// Fichiers uploadés (photos des éléments), servis par le backend uniquement.
app.use('/uploads', express.static(uploadsDir));

app.get('/', (req, res) => res.json({ status: 'ok', service: 'telecom-backend API' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API démarrée sur http://localhost:${PORT}`);
  console.log(`Origines frontend autorisées : ${frontendOrigins.join(', ')}`);
});
