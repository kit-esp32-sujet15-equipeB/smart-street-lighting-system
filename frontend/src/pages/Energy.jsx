import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { api } from '../services/api';
import StatCard from '../components/StatCard';

export default function Energy() {
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // On demande les stats pour chaque lampadaire
    const deviceIds = ['lamp-01', 'lamp-02', 'lamp-03'];
    Promise.all(
      deviceIds.map((deviceId) => api.getEnergyStats({ deviceId }))
    )
      .then((responses) => {
        const all = responses.flatMap((r) => r.data || []);
        setStats(all);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <p>Chargement...</p>;
  if (error) return <p className="error">{error}</p>;

  if (stats.length === 0) {
    return (
      <div>
        <h1>Économie d'énergie</h1>
        <p className="error">
          Aucune donnée. Vérifie que les mesures sont bien en base et que le
          backend reçoit <code>?deviceId=</code>.
        </p>
      </div>
    );
  }

  const totalConsumed = stats.reduce((s, d) => s + (d.energyConsumedWh || 0), 0);
  const totalPermanent = stats.reduce((s, d) => s + (d.energyPermanentWh || 0), 0);
  const totalSaved = totalPermanent - totalConsumed;
  const totalPercent = totalPermanent
    ? ((totalSaved / totalPermanent) * 100).toFixed(1)
    : 0;

  const chartData = stats.map((d) => ({
    date: d._id,
    Consommé: Number((d.energyConsumedWh || 0).toFixed(1)),
    Permanent: d.energyPermanentWh || 0,
  }));

  return (
    <div>
      <h1>Économie d'énergie</h1>

      <div className="stats-grid">
        <StatCard
          label="Énergie économisée"
          value={(totalSaved / 1000).toFixed(2)}
          unit="kWh"
          tone="green"
        />
        <StatCard
          label="Pourcentage économisé"
          value={totalPercent}
          unit="%"
          tone="green"
        />
        <StatCard
          label="Énergie consommée"
          value={(totalConsumed / 1000).toFixed(2)}
          unit="kWh"
        />
        <StatCard
          label="Éclairage permanent"
          value={(totalPermanent / 1000).toFixed(2)}
          unit="kWh"
        />
      </div>

      <h2>Consommation par lampadaire</h2>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis
              label={{ value: 'Wh', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip />
            <Legend />
            <Bar dataKey="Consommé" fill="#0ea5e9" />
            <Bar dataKey="Permanent" fill="#94a3b8" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Détail par lampadaire</h2>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Lampadaire</th>
              <th>Heures ON</th>
              <th>Consommé (Wh)</th>
              <th>Permanent (Wh)</th>
              <th>Économisé (Wh)</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((d) => (
              <tr key={d._id}>
                <td>{d._id}</td>
                <td>{(d.hoursOn || 0).toFixed(1)}</td>
                <td>{(d.energyConsumedWh || 0).toFixed(1)}</td>
                <td>{d.energyPermanentWh || 0}</td>
                <td className="saved-cell">
                  {(d.savedWh || 0).toFixed(1)}
                </td>
                <td>{(d.savingsPercent || 0).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}