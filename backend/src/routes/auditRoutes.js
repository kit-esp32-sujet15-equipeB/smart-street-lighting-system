const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const AuditLog = require('../models/AuditLog');

router.use(auth, authorize('ADMIN'));

router.get('/', async (req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .sort({ timestamp: -1 })
      .limit(200)
      .populate('userId', 'email name role');
    res.json(logs);
  } catch (e) { next(e); }
});

module.exports = router;