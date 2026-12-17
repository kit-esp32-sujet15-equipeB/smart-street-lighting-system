const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const audit = require('../middleware/audit');
const lampController = require('../controllers/lampController');

router.use(auth); // Toutes les routes nécessitent un token

router.get('/', lampController.getAll);
router.post('/', authorize('ADMIN'), audit('CREATE_LAMP', (req) => req.body.deviceId), lampController.create);
router.put('/:id', authorize('ADMIN'), audit('UPDATE_LAMP'), lampController.update);
router.delete('/:id', authorize('ADMIN'), audit('DELETE_LAMP'), lampController.delete);
router.post('/:id/command', audit('COMMAND_LAMP'), lampController.sendCommand);

module.exports = router;