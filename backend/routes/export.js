const express = require('express');
const exportController = require('../controllers/exportController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/csv', exportController.exportCsv);
router.get('/xlsx', exportController.exportXlsx);
router.get('/pdf', exportController.exportPdf);
router.get('/pdf/:id', exportController.exportPdfOne);
router.get('/fiche/:id/xlsx', exportController.exportFicheXlsx);

module.exports = router;
