import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <aside className="sidebar">
      <h2>Smart Lighting</h2>
      <nav>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/alerts">Alertes</NavLink>
        {user?.role === 'ADMIN' && (
          <>
            <NavLink to="/energy">Énergie</NavLink>
            <NavLink to="/admin/users">Utilisateurs</NavLink>
            <NavLink to="/admin/lamps">Lampadaires</NavLink>
            <NavLink to="/admin/audit">Audit</NavLink>
          </>
        )}
      </nav>
      <div className="sidebar-footer">
        <button className="theme-toggle" onClick={toggleTheme}>
          {theme === 'light' ? '🌙 Mode sombre' : '☀️ Mode clair'}
        </button>
        <button onClick={handleLogout}>Déconnexion</button>
        <span>{user?.email} ({user?.role})</span> 
      </div>
    </aside>
  );
}