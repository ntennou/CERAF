const express = require('express');
const usersController = require('../controllers/usersController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

const router = express.Router();

// Toute la gestion des comptes (création, modification, rôle, suppression)
// est réservée à l'administrateur, qui a tous les droits sur les comptes
// techniciens : créer, modifier, promouvoir/rétrograder, supprimer.
router.use(requireAuth, requireAdmin);

router.get('/', usersController.list);
router.post('/', uploadPhoto, usersController.create);          // créer un technicien
router.put('/:id', uploadPhoto, usersController.update);         // modifier un technicien
router.put('/:id/role', usersController.updateRole);
router.delete('/:id', usersController.remove);      // supprimer un technicien

module.exports = router;
