import { Link } from 'react-router-dom';
import { useEffect, useState, useCallback } from 'react';
import { useLamps } from '../hooks/useLamps';
import { useRealtime } from '../hooks/useRealtime';
import { api } from '../services/api';
import BadgeSource from '../components/BadgeSource';

export default function Dashboard() {
  const { lamps, loading, setLamps } = useLamps();
  const [latest, setLatest] = useState({});

  const refreshLatest = useCallback(() => {
    api.getLatestMeasurements().then((res) => {
      const map = {};
      res.data.forEach((m) => {
        if (m) map[m.deviceId] = m;
      });
      setLatest(map);
    });
  }, []);

  useEffect(() => {
    refreshLatest();
  }, [refreshLatest]);

  useRealtime({
    onMeasurement: (m) => {
      if (!m) return;
      setLatest((prev) => ({ ...prev, [m.deviceId]: m }));
    },
    onLampUpdate: (lamp) => {
      if (!lamp) return;
      setLamps((prev) =>
        prev.map((l) => (l._id === lamp._id ? { ...l, ...lamp } : l))
      );
    },
    pollFallback: refreshLatest,
  });

  if (loading) return <p>Chargement...</p>;

  return (
    <div>
      <h1>Dashboard</h1>
      <div className="grid-cards">
        {lamps.map((l) => {
          const m = latest[l.deviceId];
          return (
            <Link key={l._id} to={`/lamps/${l._id}`} className="card">
              <div className="card-header">
                <h3>{l.name}</h3>
                {m && <BadgeSource source={m.source} />}
              </div>
              <p>
                Zone <strong>{l.zone}</strong>
              </p>
              <p>
                État :{' '}
                <span className={l.state === 'ON' ? 'on' : 'off'}>
                  {l.state}
                </span>
              </p>
              <p>Mode : {l.mode}</p>
              <p>Seuil : {l.threshold} lux</p>
              {m && (
                <p>
                  Luminosité : <strong>{m.luminosity} lux</strong>
                </p>
              )}
              {l.fault && <p className="fault">⚠ {l.fault}</p>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}