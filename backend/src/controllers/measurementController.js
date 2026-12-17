const Measurement = require('../models/Measurement');

exports.getHistory = async (req, res, next) => {
  try {
    const { deviceId, from, to, limit = 100 } = req.query;
    const filter = {};
    if (deviceId) filter.deviceId = deviceId;
    if (from || to) {
      filter.timestamp = {};
      if (from) filter.timestamp.$gte = new Date(from);
      if (to) filter.timestamp.$lte = new Date(to);
    }
    const measurements = await Measurement.find(filter)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));
    res.json(measurements);
  } catch (error) { next(error); }
};

exports.getLatest = async (req, res, next) => {
  try {
    const measurements = await Measurement.aggregate([
      { $sort: { timestamp: -1 } },
      { $group: { _id: '$deviceId', doc: { $first: '$$ROOT' } } },
      { $replaceRoot: { newRoot: '$doc' } }
    ]);
    res.json(measurements);
  } catch (error) { next(error); }
};