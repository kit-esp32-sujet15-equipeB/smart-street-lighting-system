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

  useEffect(() => {
    api.getEnergyStats().then((res) => {
      setStats(res.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <p>Chargement...</p>;

  const totalConsumed = stats.reduce((s, d) => s + d.energyConsumedWh, 0);
  const totalPermanent = stats.reduce((s, d) => s + d.energyPermanentWh, 0);
  const totalSaved = totalPermanent - totalConsumed;
  const totalPercent = totalPermanent
    ? ((totalSaved / totalPermanent) * 100).toFixed(1)
    : 0;

  const chartData = [...stats]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date.slice(5),
      Consommé: d.energyConsumedWh,
      Permanent: d.energyPermanentWh,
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

      <h2>Consommation par jour</h2>
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis label={{ value: 'Wh', angle: -90, position: 'insideLeft' }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Consommé" fill="#0ea5e9" />
            <Bar dataKey="Permanent" fill="#94a3b8" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Détail par jour</h2>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Heures ON</th>
              <th>Consommé (Wh)</th>
              <th>Permanent (Wh)</th>
              <th>Économisé (Wh)</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {[...stats]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.hoursOn}</td>
                  <td>{d.energyConsumedWh}</td>
                  <td>{d.energyPermanentWh}</td>
                  <td className="saved-cell">{d.savedWh}</td>
                  <td>{d.savingsPercent}%</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}