

const required = ['MONGODB_URI', 'JWT_SECRET', 'MQTT_URL', 'MQTT_USERNAME', 'MQTT_PASSWORD'];

required.forEach((key) => {
  if (!process.env[key]) {
    console.warn(`[env] Variable manquante : ${key}`);
  }
});

module.exports = {
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  mqttUrl: process.env.MQTT_URL,
  mqttUsername: process.env.MQTT_USERNAME,
  mqttPassword: process.env.MQTT_PASSWORD,
  mqttClientId: process.env.MQTT_CLIENT_ID,
  mqttTopics: {
    telemetry: process.env.MQTT_TOPIC_TELEMETRY,
    status: process.env.MQTT_TOPIC_STATUS,
    command: process.env.MQTT_TOPIC_COMMAND
  },
  port: process.env.PORT || 5000
};