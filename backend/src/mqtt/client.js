const fs = require('fs');
const path = require('path');
const mqtt = require('mqtt');

const caPath = path.join(__dirname, 'certs', 'emqxsl-ca.crt');
console.log('[MQTT] CA path:', caPath);
console.log('[MQTT] CA exists:', fs.existsSync(caPath));
console.log('[MQTT] URL:', process.env.MQTT_URL);

const options = {
  clientId: process.env.MQTT_CLIENT_ID,
  username: process.env.MQTT_USERNAME,
  password: process.env.MQTT_PASSWORD,
  clean: true,
  reconnectPeriod: 5000,
  connectTimeout: 10000,
  ca: fs.readFileSync(caPath)
};

const client = mqtt.connect(process.env.MQTT_URL, options);

client.on('connect', () => {
  console.log('[MQTT] connecté');
  client.subscribe(process.env.MQTT_TOPIC_TELEMETRY);
  client.subscribe(process.env.MQTT_TOPIC_STATUS);
});

client.on('reconnect', () => console.log('[MQTT] tentative de reconnexion...'));
client.on('offline', () => console.log('[MQTT] offline'));
client.on('close', () => console.log('[MQTT] connexion fermée'));
client.on('error', (err) => console.error('[MQTT] erreur:', err.message || err));
client.on('message', (topic, payload) => {
  console.log('[MQTT] message reçu:', topic, payload.toString());
});

module.exports = client;