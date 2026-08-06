// Génère frontend/config.js en fichier statique à partir de la variable
// d'environnement API_BASE_URL. À exécuter comme "commande de build" sur
// les hébergeurs de sites statiques (Netlify, Vercel, Render Static Site,
// Cloudflare Pages, GitHub Actions, etc.), qui n'exécutent pas de serveur
// Node en continu et ne peuvent donc pas générer /config.js à la volée
// comme le fait server.js en local.
const fs = require('fs');
const path = require('path');

const apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:3000';

const content = `window.API_BASE_URL = ${JSON.stringify(apiBaseUrl)};\n`;

fs.writeFileSync(path.join(__dirname, 'config.js'), content);

console.log(`config.js généré avec API_BASE_URL = ${apiBaseUrl}`);
