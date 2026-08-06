const express = require('express');
const fichesController = require('../controllers/fichesController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', fichesController.list);
router.get('/:id', fichesController.getOne);
router.post('/', fichesController.create);
router.put('/:id', fichesController.update);
router.delete('/:id', requireAdmin, fichesController.remove);

module.exports = router;
