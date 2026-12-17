const mongoose = require('mongoose');

const lampSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  zone: { type: String, required: true },
  mode: { type: String, enum: ['auto', 'manual'], default: 'auto' },
  threshold: { type: Number, default: 15 }, // lux
  state: { type: String, enum: ['ON', 'OFF'], default: 'OFF' },
  fault: { type: String, enum: [null, 'lamp_failure', 'sensor_failure'], default: null },
  powerWatts: { type: Number, default: 10 }, // Puissance de la lampe
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  lastSeen: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Lamp', lampSchema);