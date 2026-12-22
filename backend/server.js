require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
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

// Créer le serveur HTTP + Socket.IO
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: 'http://localhost:5173', credentials: true }
});

// Exposer io aux handlers MQTT
app.set('io', io);

io.on('connection', (socket) => {
  console.log('[Socket.IO] client connecté:', socket.id);
  socket.on('disconnect', () => {
    console.log('[Socket.IO] client déconnecté:', socket.id);
  });
});

// MQTT
const mqttClient = require('./src/mqtt/client');
const { handleTelemetry, handleStatus } = require('./src/mqtt/handlers');

mqttClient.on('message', (topic, payload) => {
  if (topic.includes('telemetry')) handleTelemetry(topic, payload);
  else if (topic.includes('status')) handleStatus(topic, payload);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Backend démarré sur le port ${PORT}`));