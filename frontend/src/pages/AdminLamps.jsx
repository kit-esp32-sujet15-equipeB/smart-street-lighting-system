import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function AdminLamps() {
  const [lamps, setLamps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getLamps().then((res) => {
      setLamps(res.data);
      setLoading(false);
    });
  }, []);

  if (loading) return <p>Chargement...</p>;

  return (
    <div>
      <h1>Lampadaires</h1>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Device ID</th>
              <th>Nom</th>
              <th>Zone</th>
              <th>Mode</th>
              <th>Seuil</th>
              <th>État</th>
              <th>Panne</th>
            </tr>
          </thead>
          <tbody>
            {lamps.map((l) => (
              <tr key={l._id}>
                <td>{l.deviceId}</td>
                <td>{l.name}</td>
                <td>{l.zone}</td>
                <td>{l.mode}</td>
                <td>{l.threshold} lux</td>
                <td>
                  <span className={l.state === 'ON' ? 'on' : 'off'}>
                    {l.state}
                  </span>
                </td>
                <td>
                  {l.fault ? (
                    <span className="fault">{l.fault}</span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}