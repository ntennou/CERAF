const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

const router = express.Router();

// L'auto-inscription a été retirée : un compte est désormais toujours créé
// par un administrateur, via POST /api/users (voir routes/users.js).
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);
router.put('/me', requireAuth, uploadPhoto, authController.updateMe);
router.put('/location', requireAuth, authController.updateLocation);

module.exports = router;
