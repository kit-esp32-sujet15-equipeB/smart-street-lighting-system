const Measurement = require('../models/Measurement');

// a) Économie d'énergie par jour ($match + $group)
exports.getEnergyStats = async (req, res, next) => {
  try {
    const { deviceId, from, to } = req.query;
    const start = from ? new Date(from) : new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const end = to ? new Date(to) : new Date();

    const stats = await Measurement.aggregate([
      { $match: { deviceId, timestamp: { $gte: start, $lte: end } } },
      { $group: {
          _id: '$deviceId',
          hoursOn: { $sum: { $cond: [{ $eq: ['$lampState', 'ON'] }, 300/3600, 0] } },
          avgLuminosity: { $avg: '$luminosity' }
      }},
      { $project: {
          hoursOn: 1,
          avgLuminosity: 1,
          energyConsumedWh: { $multiply: ['$hoursOn', 10] },
          energyPermanentWh: 240,
          savedWh: { $subtract: [240, { $multiply: ['$hoursOn', 10] }] },
          savingsPercent: {
            $multiply: [
              { $divide: [{ $subtract: [240, { $multiply: ['$hoursOn', 10] }] }, 240] },
              100
            ]
          }
      }}
    ]);

    res.json(stats);
  } catch (error) { next(error); }
};

// b) Répartition par tranche de luminosité ($bucket)
exports.getLuminosityBuckets = async (req, res, next) => {
  try {
    const { deviceId } = req.query;
    const buckets = await Measurement.aggregate([
      { $match: { deviceId } },
      { $bucket: {
          groupBy: '$luminosity',
          boundaries: [0, 10, 20, 50, 100, 1000],
          default: 'other',
          output: { count: { $sum: 1 }, avgLampState: { $first: '$lampState' } }
      }}
    ]);
    res.json(buckets);
  } catch (error) { next(error); }
};

// c) Statistiques par zone ($group + $sort)
exports.getZoneStats = async (req, res, next) => {
  try {
    const last7Days = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const stats = await Measurement.aggregate([
      { $match: { timestamp: { $gte: last7Days } } },
      { $group: { _id: '$zone', totalMeasurements: { $sum: 1 }, avgLuminosity: { $avg: '$luminosity' } } },
      { $sort: { totalMeasurements: -1 } }
    ]);
    res.json(stats);
  } catch (error) { next(error); }
};