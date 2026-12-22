require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Connexion DB
connectDB();

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/lamps', require('./src/routes/lampRoutes'));
app.use('/api/measurements', require('./src/routes/measurementRoutes'));
app.use('/api/alerts', require('./src/routes/alertRoutes'));
app.use('/api/stats', require('./src/routes/statsRoutes'));
app.use('/api/audit', require('./src/routes/auditRoutes'));
app.use('/api/admin', require('./src/routes/adminRoutes'));
// Gestionnaire d'erreurs centralisé
app.use(errorHandler);

// MQTT
const mqttClient = require('./src/mqtt/client');
const { handleTelemetry, handleStatus } = require('./src/mqtt/handlers');

mqttClient.on('message', (topic, payload) => {
  if (topic.includes('telemetry')) handleTelemetry(topic, payload);
  else if (topic.includes('status')) handleStatus(topic, payload);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend démarré sur le port ${PORT}`));