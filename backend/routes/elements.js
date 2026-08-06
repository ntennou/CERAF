const express = require('express');
const elementsController = require('../controllers/elementsController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

const router = express.Router();

router.use(requireAuth);

router.get('/', elementsController.list);
router.get('/:id', elementsController.getOne);
router.post('/', uploadPhoto, elementsController.create);
router.put('/:id', uploadPhoto, elementsController.update);
router.delete('/:id', requireAdmin, elementsController.remove);

module.exports = router;
