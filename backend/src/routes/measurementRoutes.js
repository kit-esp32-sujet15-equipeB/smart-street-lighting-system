const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const controller = require('../controllers/measurementController');

router.use(auth);

router.get('/', controller.getHistory);
router.get('/latest', controller.getLatest);

module.exports = router;