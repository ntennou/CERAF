require('dotenv').config();

/* Petit serveur statique pour le frontend, complètement indépendant du backend.
   Le frontend ne fait que servir des fichiers HTML/CSS/JS ; toute la logique
   métier et les données passent par l'API (voir ../backend). */
const express = require('express');

const app = express();

// config.js est généré dynamiquement à partir de la variable d'environnement
// API_BASE_URL (voir .env), pour éviter de coder l'URL du backend en dur
// dans un fichier statique.
app.get('/config.js', (req, res) => {
  const apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:3000';
  res.type('application/javascript');
  res.send(`window.API_BASE_URL = ${JSON.stringify(apiBaseUrl)};\n`);
});

app.use(express.static(__dirname));

app.get('/', (req, res) => res.redirect('/login.html'));

const PORT = process.env.PORT || 5500;
app.listen(PORT, () => {
  console.log(`Frontend démarré sur http://localhost:${PORT}`);
  console.log(`API_BASE_URL = ${process.env.API_BASE_URL || 'http://localhost:3000'}`);
});
