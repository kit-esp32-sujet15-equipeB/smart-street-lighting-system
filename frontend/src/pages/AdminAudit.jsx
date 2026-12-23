import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function AdminAudit() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getAuditLogs()
      .then((res) => {
        setLogs(res.data || []);
        setLoading(false);
      })
      .catch(() => {
        setError('Route /api/audit non disponible sur le backend.');
        setLoading(false);
      });
  }, []);

  if (loading) return <p>Chargement...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>Journal d'audit</h1>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Cible</th><th>IP</th></tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log._id}>
                <td>{new Date(log.timestamp).toLocaleString('fr-FR')}</td>
                <td>{log.userId?.email || log.userId?.name || 'N/A'}</td>
                <td>{log.action}</td>
                <td>{log.target}</td>
                <td>{log.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}