const Alert = require('../models/Alert');

exports.getAll = async (req, res, next) => {
  try {
    const alerts = await Alert.find().sort({ timestamp: -1 }).limit(200);
    res.json(alerts);
  } catch (error) {
    next(error);
  }
};

exports.acknowledge = async (req, res, next) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { acknowledged: true, acknowledgedBy: req.user.userId },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ error: 'Alerte introuvable' });
    }
    res.json(alert);
  } catch (error) {
    next(error);
  }
};