const AuditLog = require('../models/AuditLog');

module.exports = (action, getTarget) => {
  return async (req, res, next) => {
    // Exécuter après la réponse
    res.on('finish', async () => {
      try {
        await AuditLog.create({
          userId: req.user?.userId,
          action,
          target: getTarget ? getTarget(req) : req.params.id,
          details: req.body,
          ip: req.ip
        });
      } catch (err) {
        console.error('Erreur audit:', err.message);
      }
    });
    next();
  };
};