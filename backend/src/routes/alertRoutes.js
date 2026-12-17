const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const alertController = require('../controllers/alertController');

router.use(auth);

router.get('/', alertController.getAll);
router.put('/:id/ack', authorize('ADMIN'), alertController.acknowledge);

module.exports = router;