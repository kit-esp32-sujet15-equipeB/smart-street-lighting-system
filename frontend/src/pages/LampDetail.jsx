import { useParams, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useMeasurements } from '../hooks/useMeasurements';
import BadgeSource from '../components/BadgeSource';
import { useAuth } from '../contexts/AuthContext';

export default function LampDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [lamp, setLamp] = useState(null);
  const [lampError, setLampError] = useState(null);
  const [commandStatus, setCommandStatus] = useState('');

  // 1. Charger le lampadaire via la liste complète (pas de GET /lamps/:id)
  useEffect(() => {
    api
      .getLamp(id)
      .then((res) => {
        if (res.data) setLamp(res.data);
        else setLampError('Lampadaire introuvable');
      })
      .catch((e) => setLampError(e.message));
  }, [id]);

  // 2. Charger les mesures avec le deviceId (lamp-01), pas l'_id MongoDB
  const { measurements, loading } = useMeasurements(lamp?.deviceId);

  async function send(cmd) {
    setCommandStatus('Envoi...');
    try {
      await api.sendCommand(lamp._id, cmd);
      setCommandStatus('✓ ' + cmd);
      setTimeout(() => setCommandStatus(''), 2000);
    } catch (e) {
      setCommandStatus('✗ Erreur');
    }
  }

  if (lampError) return <p className="error">{lampError}</p>;
  if (!lamp) return <p>Chargement...</p>;
  if (loading) return <p>Chargement des mesures...</p>;

  const chartData = measurements.map((m) => ({
    time: new Date(m.timestamp).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    luminosity: m.luminosity,
  }));

  const last = measurements[measurements.length - 1];

  const canCommand =
    user?.role === 'ADMIN' ||
    (user?.role === 'USER' && lamp.owner === user._id);

  return (
    <div>
      <Link to="/dashboard" className="back-link">← Retour</Link>
      <h1>{lamp.name}</h1>

      <div className="detail-header">
        <div>
          <strong>Zone :</strong> {lamp.zone}
        </div>
        <div>
          <strong>État :</strong>{' '}
          <span className={lamp.state === 'ON' ? 'on' : 'off'}>
            {lamp.state}
          </span>
        </div>
        <div>
          <strong>Mode :</strong> {lamp.mode}
        </div>
        <div>
          <strong>Seuil :</strong> {lamp.threshold} lux
        </div>
        {last && <BadgeSource source={last.source} />}
      </div>

      <div className="commands">
        <button onClick={() => send('ON')} disabled={!canCommand}>
          Allumer
        </button>
        <button onClick={() => send('OFF')} disabled={!canCommand}>
          Éteindre
        </button>
        {commandStatus && <span className="cmd-status">{commandStatus}</span>}
        {!canCommand && (
          <span className="cmd-status" style={{ color: '#dc2626' }}>
            Non autorisé
          </span>
        )}
      </div>

      <h2>Luminosité sur 24h</h2>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="time"
              tick={{ fontSize: 11 }}
              interval={Math.floor(chartData.length / 8)}
            />
            <YAxis
              label={{
                value: 'lux',
                angle: -90,
                position: 'insideLeft',
              }}
            />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="luminosity"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}