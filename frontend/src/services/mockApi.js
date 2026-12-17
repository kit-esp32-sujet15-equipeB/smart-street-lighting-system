// ============================================================
// MOCK API — données simulées conformes au contrat API
// Sera remplacé par le vrai backend à l'étape 12
// ============================================================

const devices = [
  {
    _id: 'l1',
    deviceId: 'lamp-01',
    name: 'Lampadaire Avenue Hassan II',
    zone: 'A',
    mode: 'auto',
    threshold: 15,
    state: 'ON',
    fault: null,
    owner: 'u-user',
  },
  {
    _id: 'l2',
    deviceId: 'lamp-02',
    name: 'Lampadaire Rue Ibn Battouta',
    zone: 'A',
    mode: 'auto',
    threshold: 15,
    state: 'OFF',
    fault: null,
    owner: 'u-user',
  },
  {
    _id: 'l3',
    deviceId: 'lamp-03',
    name: 'Lampadaire Place Al Khaima',
    zone: 'B',
    mode: 'manual',
    threshold: 20,
    state: 'ON',
    fault: 'lamp_failure',
    owner: 'u-user',
  },
];

function makeMeasurements(deviceId, hours = 24) {
  const arr = [];
  const now = Date.now();
  for (let i = hours * 2; i >= 0; i--) {
    const ts = new Date(now - i * 30 * 60 * 1000);
    const hour = ts.getHours();
    const isNight = hour >= 18 || hour < 6;
    const lum = isNight ? 8 + Math.random() * 6 : 40 + Math.random() * 60;
    arr.push({
      _id: `${deviceId}-${i}`,
      deviceId,
      timestamp: ts.toISOString(),
      source: 'simulated',
      luminosity: +lum.toFixed(1),
      lampState: isNight ? 'ON' : 'OFF',
      mode: 'auto',
      fault: null,
    });
  }
  return arr;
}

const allMeasurements = devices.flatMap((d) => makeMeasurements(d.deviceId));

const alerts = [
  {
    _id: 'a1',
    deviceId: 'lamp-03',
    type: 'FAULT',
    message: 'Panne lampe détectée',
    timestamp: new Date(Date.now() - 3600e3).toISOString(),
    acknowledged: false,
    acknowledgedBy: null,
  },
  {
    _id: 'a2',
    deviceId: 'lamp-01',
    type: 'OFFLINE',
    message: 'Lampadaire hors ligne depuis 2 min',
    timestamp: new Date(Date.now() - 7200e3).toISOString(),
    acknowledged: false,
    acknowledgedBy: null,
  },
];

const energyStats = Array.from({ length: 7 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - i);
  const hoursOn = 6 + Math.random() * 2;
  const consumed = hoursOn * 10;
  return {
    deviceId: 'lamp-01',
    date: d.toISOString().slice(0, 10),
    hoursOn: +hoursOn.toFixed(1),
    energyConsumedWh: +consumed.toFixed(1),
    energyPermanentWh: 240,
    savedWh: +(240 - consumed).toFixed(1),
    savingsPercent: +(((240 - consumed) / 240) * 100).toFixed(1),
  };
});

const users = [
  { _id: 'u-admin', email: 'admin@test.com', name: 'Admin', role: 'ADMIN', zone: 'ALL' },
  { _id: 'u-user', email: 'user@test.com', name: 'User', role: 'USER', zone: 'A' },
];

const auditLogs = Array.from({ length: 10 }, (_, i) => ({
  _id: 'log' + i,
  userId: 'u-admin',
  action: i % 2 ? 'COMMAND_LAMP' : 'UPDATE_THRESHOLD',
  target: 'lamp-0' + ((i % 3) + 1),
  details: { command: 'ON' },
  timestamp: new Date(Date.now() - i * 3600e3).toISOString(),
  ip: '192.168.1.10',
}));

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------
// Méthodes exposées (mêmes noms que le vrai backend)
// ------------------------------------------------------------

export const login = async (email, password) => {
  await delay(200);
  const u = users.find((u) => u.email === email);
  if (!u) throw new Error('User not found');
  return { data: { user: u, token: 'mock-jwt-' + u.role } };
};

export const getLamps = async () => ({ data: devices });

export const getLamp = async (id) => ({
  data: devices.find((d) => d._id === id || d.deviceId === id),
});

export const sendCommand = async (id, command) => {
  await delay(150);
  const d = devices.find((d) => d._id === id || d.deviceId === id);
  if (command === 'ON') d.state = 'ON';
  if (command === 'OFF') d.state = 'OFF';
  return { data: d };
};

export const getMeasurements = async ({ deviceId } = {}) => {
  await delay(200);
  const list = deviceId
    ? allMeasurements.filter(
        (m) =>
          m.deviceId === deviceId ||
          m.deviceId === devices.find((d) => d._id === deviceId)?.deviceId
      )
    : allMeasurements;
  return { data: list };
};

export const getLatestMeasurements = async () => {
  await delay(100);
  return {
    data: devices.map((d) => {
      const list = allMeasurements.filter((m) => m.deviceId === d.deviceId);
      return list[list.length - 1];
    }),
  };
};

export const getAlerts = async () => ({ data: alerts });

export const ackAlert = async (id) => {
  const a = alerts.find((a) => a._id === id);
  if (a) a.acknowledged = true;
  return { data: a };
};

export const getEnergyStats = async () => ({ data: energyStats });
export const getUsers = async () => ({ data: users });
export const getAuditLogs = async () => ({ data: auditLogs });