const mongoose = require('mongoose');

const measurementSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, index: true },
  timestamp: { type: Date, required: true, default: Date.now },
  source: { type: String, enum: ['real', 'simulated'], required: true },
  luminosity: { type: Number, required: true },
  lampState: { type: String, enum: ['ON', 'OFF'], required: true },
  mode: { type: String, enum: ['auto', 'manual'] },
  fault: { type: String, default: null },
  zone: { type: String }
});

// Index composé obligatoire
measurementSchema.index({ deviceId: 1, timestamp: -1 });
measurementSchema.index({ zone: 1, timestamp: -1 });

module.exports = mongoose.model('Measurement', measurementSchema);