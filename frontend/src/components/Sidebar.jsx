import { Link } from 'react-router-dom';

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <h2>Smart Lighting</h2>
      <nav>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/alerts">Alertes</Link>
        <Link to="/energy">Énergie</Link>
        <Link to="/admin/users">Utilisateurs</Link>
        <Link to="/admin/lamps">Lampadaires</Link>
        <Link to="/admin/audit">Audit</Link>
      </nav>
    </aside>
  );
}