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
  const { measurements, loading } = useMeasurements(id);
  const [lamp, setLamp] = useState(null);
  const [commandStatus, setCommandStatus] = useState('');

  useEffect(() => {
    api.getLamp(id).then((res) => setLamp(res.data));
  }, [id]);

  async function send(cmd) {
    setCommandStatus('Envoi...');
    try {
      const res = await api.sendCommand(id, cmd);
      setLamp(res.data);
      setCommandStatus('✓ ' + cmd);
      setTimeout(() => setCommandStatus(''), 2000);
    } catch (e) {
      setCommandStatus('✗ Erreur');
    }
  }

  if (loading || !lamp) return <p>Chargement...</p>;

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
      <Link to="/dashboard">← Retour</Link>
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
        <button onClick={() => send('MODE:AUTO')} disabled={!canCommand}>
          Mode Auto
        </button>
        <button onClick={() => send('MODE:MANUAL')} disabled={!canCommand}>
          Mode Manuel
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