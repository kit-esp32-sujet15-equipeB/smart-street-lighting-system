const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const statsController = require('../controllers/statsController');

router.use(auth);

router.get('/energy', authorize('ADMIN'), statsController.getEnergyStats);
router.get('/luminosity-buckets', authorize('ADMIN'), statsController.getLuminosityBuckets);
router.get('/zones', authorize('ADMIN'), statsController.getZoneStats);

module.exports = router;