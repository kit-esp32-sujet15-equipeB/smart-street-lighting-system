const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mqtt = require('mqtt');
const fs = require('fs');

const caPath = path.join(__dirname, '..', 'mqtt', 'certs', 'emqxsl-ca.crt');

const client = mqtt.connect(process.env.MQTT_URL, {
  clientId: (process.env.MQTT_CLIENT_ID || 'sim') + '-simulator',
  username: process.env.MQTT_USERNAME,
  password: process.env.MQTT_PASSWORD,
  clean: true,
  reconnectPeriod: 5000,
  connectTimeout: 10000,
  ca: fs.readFileSync(caPath)
});

const TELEMETRY_TOPIC = process.env.MQTT_TOPIC_TELEMETRY;

function luminosityForHour(hour) {
  if (hour >= 18 || hour < 6) return 5 + Math.random() * 10;
  return 40 + Math.random() * 60;
}

function buildMeasurement(deviceId, timestamp, zone, forcedFault = null) {
  const hour = new Date(timestamp).getHours();
  const luminosity = luminosityForHour(hour);
  const lampState = luminosity < 15 ? 'ON' : 'OFF';
  return {
    deviceId,
    timestamp: new Date(timestamp).toISOString(),
    source: 'simulated',
    luminosity: Number(luminosity.toFixed(2)),
    lampState,
    mode: 'auto',
    fault: forcedFault,
    zone
  };
}

async function simulateLamp(deviceId, zone, days = 7) {
  const now = Date.now();
  const start = now - days * 24 * 3600 * 1000;
  const stepMs = 5 * 60 * 1000;
  let count = 0;

  for (let t = start; t <= now; t += stepMs) {
    const fault = Math.random() < 0.02 ? 'lamp_failure' : null;
    const payload = buildMeasurement(deviceId, t, zone, fault);
    client.publish(TELEMETRY_TOPIC, JSON.stringify(payload));
    count++;

    // Ralentir pour respecter le quota EMQX (10 msg/s max)
    await new Promise((r) => setTimeout(r, 100));
  }
  return count;
}
async function runSimulation() {
  console.log('[simulator] Démarrage simulation 7 jours...');
  const lamps = [
    { deviceId: 'lamp-01', zone: 'A' },
    { deviceId: 'lamp-02', zone: 'A' },
    { deviceId: 'lamp-03', zone: 'B' }
  ];
  let total = 0;
  for (const lamp of lamps) {
    const n = await simulateLamp(lamp.deviceId, lamp.zone, 7);
    console.log(`[simulator] ${lamp.deviceId} : ${n} mesures publiées`);
    total += n;
  }
  console.log(`[simulator] Total : ${total} mesures publiées`);
  process.exit(0);
}

client.on('connect', () => {
  console.log('[simulator] connecté');
  setTimeout(runSimulation, 1000);
});

client.on('error', (err) => {
  console.error('[simulator] erreur MQTT:', err.message || err);
  process.exit(1);
});
/*eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2YjIzMTMzOTUxNmY2ODFlYmVjY2Q1ZDgiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3OTc1MTgwODMsImV4cCI6MTc5NzYwNDQ4M30.AQQ6wOZ5WePbzsFkQTmSVuc8XFhPUYVZQhtqJ-4Vjg8 */
/*eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2YjIzMTMzOTUxNmY2ODFlYmVjY2Q1ZDgiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3OTc1MTkyMjIsImV4cCI6MTc5NzYwNTYyMn0.2jq25haUoQkqA5ptWdS7m1_m6d7gREq0KaAVw0QCxPY */
/*eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2YjIzMTMzOTUxNmY2ODFlYmVjY2Q1ZDgiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3OTc1MjA4NTgsImV4cCI6MTc5NzYwNzI1OH0.YvFuqVCxR3OLemLvOvbLSHithSDO_jsGLHClVjOzLqk */