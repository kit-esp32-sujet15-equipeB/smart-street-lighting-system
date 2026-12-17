const Lamp = require('../models/Lamp');
const mqttClient = require('../mqtt/client');

exports.getAll = async (req, res, next) => {
  try {
    let filter = {};
    // USER ne voit que ses lampadaires ou ceux de sa zone
    if (req.user.role === 'USER') {
      filter = { $or: [{ owner: req.user.userId }, { zone: req.user.zone }] };
    }
    const lamps = await Lamp.find(filter).populate('owner', 'email name');
    res.json(lamps);
  } catch (error) { next(error); }
};

exports.create = async (req, res, next) => {
  try {
    const lamp = await Lamp.create(req.body);
    res.status(201).json(lamp);
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  try {
    const lamp = await Lamp.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!lamp) return res.status(404).json({ error: 'Lampadaire introuvable' });
    res.json(lamp);
  } catch (error) { next(error); }
};

exports.delete = async (req, res, next) => {
  try {
    await Lamp.findByIdAndDelete(req.params.id);
    res.json({ message: 'Supprimé' });
  } catch (error) { next(error); }
};

exports.sendCommand = async (req, res, next) => {
  try {
    const lamp = await Lamp.findById(req.params.id);
    if (!lamp) return res.status(404).json({ error: 'Lampadaire introuvable' });

    // Contrôle de propriété pour USER
    if (req.user.role === 'USER') {
      const isOwner = lamp.owner && lamp.owner.toString() === req.user.userId;
      const inZone = lamp.zone === req.user.zone;
      if (!isOwner && !inZone) {
        return res.status(403).json({ error: 'Vous n\'êtes pas autorisé à commander ce lampadaire' });
      }
    }

    const { command } = req.body; // 'ON' | 'OFF'
    if (!['ON', 'OFF'].includes(command)) {
      return res.status(400).json({ error: 'Commande invalide' });
    }

    // Publier sur MQTT
    const topic = `${process.env.MQTT_TOPIC_COMMAND}/${lamp.deviceId}`;
    mqttClient.publish(topic, JSON.stringify({ command, timestamp: new Date().toISOString() }));

    res.json({ message: 'Commande envoyée', command, deviceId: lamp.deviceId });
  } catch (error) { next(error); }
};
