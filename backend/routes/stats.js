const express = require('express');
const statsController = require('../controllers/statsController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);
router.get('/', statsController.getStats);

module.exports = router;
