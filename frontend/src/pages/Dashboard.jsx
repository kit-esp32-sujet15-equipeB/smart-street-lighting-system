import { Link } from 'react-router-dom';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useLamps } from '../hooks/useLamps';
import { useRealtime } from '../hooks/useRealtime';
import { api } from '../services/api';
import BadgeSource from '../components/BadgeSource';

export default function Dashboard() {
  const { lamps, loading, setLamps } = useLamps();
  const [latest, setLatest] = useState({});
  const [energy, setEnergy] = useState([]);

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
    // Charger les stats énergie pour les KPI
    Promise.all(['lamp-01', 'lamp-02', 'lamp-03'].map((id) =>
      api.getEnergyStats({ deviceId: id }).catch(() => ({ data: [] }))
    )).then((responses) => {
      setEnergy(responses.flatMap((r) => r.data || []));
    });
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

  const kpis = useMemo(() => {
    const total = lamps.length;
    const on = lamps.filter((l) => l.state === 'ON').length;
    const faulty = lamps.filter((l) => l.fault).length;
    const offline = lamps.filter((l) => !latest[l.deviceId]).length;
    const totalConsumed = energy.reduce((s, d) => s + (d.energyConsumedWh || 0), 0);
    const totalPermanent = energy.reduce((s, d) => s + (d.energyPermanentWh || 0), 0);
    const saved = totalPermanent - totalConsumed;
    const savedPct = totalPermanent ? (saved / totalPermanent) * 100 : 0;
    return { total, on, faulty, offline, saved, savedPct };
  }, [lamps, latest, energy]);

  if (loading) return <p>Chargement...</p>;

  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        <h1>Dashboard</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Vue temps réel de votre parc d'éclairage public
        </p>
      </div>

      {/* KPI CARDS */}
      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-accent': 'var(--primary)', '--kpi-accent-soft': 'var(--primary-soft)' }}>
          <div className="kpi-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-7 7c0 2.5 1.5 4.5 3 5.5V17h8v-2.5c1.5-1 3-3 3-5.5a7 7 0 0 0-7-7z"/>
            </svg>
          </div>
          <div className="kpi-label">Lampadaires actifs</div>
          <div className="kpi-value">
            {kpis.on}
            <span className="kpi-unit">/ {kpis.total}</span>
          </div>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${kpis.total ? (kpis.on / kpis.total) * 100 : 0}%` }} />
          </div>
        </div>

        <div className="kpi-card" style={{ '--kpi-accent': 'var(--success)', '--kpi-accent-soft': 'var(--success-soft)' }}>
          <div className="kpi-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div className="kpi-label">Énergie économisée</div>
          <div className="kpi-value">
            {(kpis.saved / 1000).toFixed(1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <div className="progress">
            <div className="progress-bar" style={{ width: `${Math.min(100, kpis.savedPct)}%` }} />
          </div>
          <div className="kpi-trend">↗ {kpis.savedPct.toFixed(1)}% vs éclairage permanent</div>
        </div>

        <div className="kpi-card" style={{ '--kpi-accent': 'var(--danger)', '--kpi-accent-soft': 'var(--danger-soft)' }}>
          <div className="kpi-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div className="kpi-label">Pannes détectées</div>
          <div className="kpi-value">{kpis.faulty}</div>
          <div className="kpi-trend">{kpis.faulty === 0 ? '✓ Aucune panne' : '⚠ Intervention requise'}</div>
        </div>

        <div className="kpi-card" style={{ '--kpi-accent': 'var(--warning)', '--kpi-accent-soft': 'var(--warning-soft)' }}>
          <div className="kpi-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10"/>
            </svg>
          </div>
          <div className="kpi-label">Hors ligne</div>
          <div className="kpi-value">{kpis.offline}</div>
          <div className="kpi-trend">{kpis.offline === 0 ? '✓ Tous connectés' : '⚠ Vérifier connexion'}</div>
        </div>
      </div>

      {/* LAMP CARDS */}
      <h2>Lampadaires</h2>
      <div className="grid-cards">
        {lamps.map((l) => {
          const m = latest[l.deviceId];
          return (
            <Link key={l._id} to={`/lamps/${l._id}`} className="card">
              <div className="card-header">
                <h3>{l.name}</h3>
                {m && <BadgeSource source={m.source} />}
              </div>
              <p>Zone <strong>{l.zone}</strong></p>
              <p>
                État{' '}
                <span className={l.state === 'ON' ? 'on' : 'off'}>
                  {l.state}
                </span>
              </p>
              <p>Mode <strong>{l.mode}</strong></p>
              <p>Seuil <strong>{l.threshold} lux</strong></p>
              {m && (
                <p>
                  Luminosité <strong>{m.luminosity} lux</strong>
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