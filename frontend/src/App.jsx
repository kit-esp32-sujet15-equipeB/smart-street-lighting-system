import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import LampDetail from './pages/LampDetail';
import Alerts from './pages/Alerts';
import Energy from './pages/Energy';
import AdminUsers from './pages/AdminUsers';
import AdminLamps from './pages/AdminLamps';
import AdminAudit from './pages/AdminAudit';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/lamps/:id" element={<LampDetail />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/energy" element={<Energy />} />
            <Route element={<ProtectedRoute role="ADMIN" />}>
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/lamps" element={<AdminLamps />} />
              <Route path="/admin/audit" element={<AdminAudit />} />
            </Route>
          </Route>
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" />} />
      </Routes>
    </BrowserRouter>
  );
}