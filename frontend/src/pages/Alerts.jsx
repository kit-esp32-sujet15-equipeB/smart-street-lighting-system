import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function Alerts() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAlerts().then((res) => {
      setAlerts(res.data);
      setLoading(false);
    });
  }, []);

  async function ack(id) {
    const res = await api.ackAlert(id);
    setAlerts((prev) => prev.map((a) => (a._id === id ? res.data : a)));
  }

  if (loading) return <p>Chargement...</p>;

  return (
    <div>
      <h1>Alertes</h1>
      {alerts.length === 0 ? (
        <p>Aucune alerte.</p>
      ) : (
        <div className="alerts-list">
          {alerts.map((a) => (
            <div
              key={a._id}
              className={`alert-item ${a.acknowledged ? 'alert-ack' : ''}`}
            >
              <div className="alert-main">
                <span className={`alert-type alert-${a.type.toLowerCase()}`}>
                  {a.type}
                </span>
                <strong>{a.deviceId}</strong>
                <span>{a.message}</span>
              </div>
              <div className="alert-meta">
                <span>
                  {new Date(a.timestamp).toLocaleString('fr-FR')}
                </span>
                {!a.acknowledged && user?.role === 'ADMIN' && (
                  <button onClick={() => ack(a._id)}>Acquitter</button>
                )}
                {a.acknowledged && (
                  <span className="acked-badge">✓ Acquittée</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}