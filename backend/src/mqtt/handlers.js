const Measurement = require('../models/Measurement');
const Lamp = require('../models/Lamp');
const Alert = require('../models/Alert');

const OFFLINE_TIMEOUT = 30000; // 30 secondes
const lastSeenMap = new Map();

const handleTelemetry = async (topic, payload) => {
  try {
    const data = JSON.parse(payload.toString());
    // Validation minimale
    if (!data.deviceId || !data.timestamp || !data.source) return;

    // Insérer la mesure
    await Measurement.create({
      deviceId: data.deviceId,
      timestamp: new Date(data.timestamp),
      source: data.source,
      luminosity: data.luminosity,
      lampState: data.lampState,
      mode: data.mode,
      fault: data.fault || null,
      zone: data.zone
    });

    // Mettre à jour le lampadaire
    await Lamp.findOneAndUpdate(
      { deviceId: data.deviceId },
      { state: data.lampState, fault: data.fault || null, lastSeen: new Date() }
    );

    // Mettre à jour lastSeen
    lastSeenMap.set(data.deviceId, Date.now());

    // Créer alerte si panne
    if (data.fault) {
      await Alert.create({
        deviceId: data.deviceId,
        type: 'FAULT',
        message: `Panne détectée : ${data.fault}`
      });
    }
  } catch (err) {
    console.error('Erreur traitement télémétrie:', err.message);
  }
};

const handleStatus = async (topic, payload) => {
  const status = payload.toString();
  const deviceId = topic.split('/').pop(); // ou extraire selon le format

  if (status === 'offline') {
    await Alert.create({
      deviceId,
      type: 'OFFLINE',
      message: `Lampadaire ${deviceId} hors ligne`
    });
  }
};

// Vérification périodique des lampadaires hors ligne
setInterval(async () => {
  const now = Date.now();
  for (const [deviceId, lastSeen] of lastSeenMap.entries()) {
    if (now - lastSeen > OFFLINE_TIMEOUT) {
      // Vérifier si une alerte OFFLINE non acquittée existe déjà
      const existing = await Alert.findOne({
        deviceId,
        type: 'OFFLINE',
        acknowledged: false
      });
      if (!existing) {
        await Alert.create({
          deviceId,
          type: 'OFFLINE',
          message: `Lampadaire ${deviceId} hors ligne depuis plus de 30s`
        });
      }
    }
  }
}, 10000);

module.exports = { handleTelemetry, handleStatus };