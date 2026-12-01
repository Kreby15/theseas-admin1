import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/submissions', label: 'Submissions' },
  { to: '/requests', label: 'Access Requests' },
  { to: '/records', label: 'Records' },
];

export default function Layout() {
  const { profile, signOut } = useAuth();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">T</span>
          <div>
            <div className="brand-name">Theseas</div>
            <div className="brand-sub">Admin</div>
          </div>
        </div>

        <nav className="nav">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="who">{profile?.full_name || 'Administrator'}</div>
          <div className="who-sub">Administrator</div>
          <button className="btn btn-tonal btn-block" onClick={signOut}>Log out</button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}