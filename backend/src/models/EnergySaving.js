const mongoose = require('mongoose');

const energySavingSchema = new mongoose.Schema({
  deviceId: { type: String, required: true },
  date: { type: Date, required: true },
  hoursOn: { type: Number, default: 0 },
  hoursOff: { type: Number, default: 0 },
  energyConsumedWh: { type: Number, default: 0 },
  energyPermanentWh: { type: Number, default: 0 },
  savedWh: { type: Number, default: 0 },
  savingsPercent: { type: Number, default: 0 }
});

energySavingSchema.index({ deviceId: 1, date: -1 });

module.exports = mongoose.model('EnergySaving', energySavingSchema);