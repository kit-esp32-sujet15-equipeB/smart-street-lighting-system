import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <aside className="sidebar">
      <h2>Smart Lighting</h2>
      <nav>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/alerts">Alertes</Link>
        {user?.role === 'ADMIN' && (
          <>
            <Link to="/energy">Énergie</Link>
            <Link to="/admin/users">Utilisateurs</Link>
            <Link to="/admin/lamps">Lampadaires</Link>
            <Link to="/admin/audit">Audit</Link>
          </>
        )}
      </nav>
      <div className="sidebar-footer">
        <span>{user?.email} ({user?.role})</span>
        <button onClick={handleLogout}>Déconnexion</button>
      </div>
    </aside>
  );
}