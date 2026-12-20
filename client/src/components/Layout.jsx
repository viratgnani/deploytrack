import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="dot" /> DeployTrack</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/deployments">Deployments</NavLink>
        </nav>
        <div className="user">
          <div className="user-name">{user?.name}</div>
          <div className="muted small">{user?.email}</div>
          <button className="btn btn-ghost" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
