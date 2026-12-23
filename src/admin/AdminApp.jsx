import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ClipboardList, Gift, LayoutDashboard, ListOrdered, Menu, Package, Receipt, ScrollText, Settings, ShieldAlert, Trophy, Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useApiMode } from '../services/api';
import Dashboard from './pages/Dashboard';
import Giveaways from './pages/Giveaways';
import Prizes from './pages/Prizes';
import Participants from './pages/Participants';
import { Entries, Transactions } from './pages/Entries';
import Winners from './pages/Winners';
import Claims from './pages/Claims';
import Fraud from './pages/Fraud';
import Audit from './pages/Audit';
import SettingsPage from './pages/Settings';
import Sample from './pages/Sample';
import styles from './Admin.module.css';

// [path, label, icon, page, part of the browser-only demo]
const PAGES = [
  ['', 'Dashboard', LayoutDashboard, Dashboard, true],
  ['giveaways', 'Giveaways', Gift, Giveaways, true],
  ['prizes', 'Prizes', Package, Prizes],
  ['participants', 'Participants', Users, Participants],
  ['entries', 'Entries', ListOrdered, Entries],
  ['winners', 'Winners', Trophy, Winners],
  ['claims', 'Claims', ClipboardList, Claims, true],
  ['fraud', 'Fraud Monitoring', ShieldAlert, Fraud],
  ['transactions', 'Transactions', Receipt, Transactions],
  ['audit-logs', 'Audit Logs', ScrollText, Audit],
  ['settings', 'Settings', Settings, SettingsPage],
];

function AdminApp() {
  const { user, logout, authReady } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    document.title = 'Admin | VELOOP Rewards';
    return () => { document.title = 'Giveaways | VELOOP Rewards'; };
  }, [pathname]);

  // wait for the saved session before deciding, so a refresh does not bounce to login
  if (!authReady) return <div className={styles.center}>Loading...</div>;
  if (!user) return <Navigate to={`/admin/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (user.role !== 'admin') {
    return (
      <main className={styles.center}>
        <div className={styles.panel}>
          <h1 className="h4">Access denied</h1>
          <p>Your account does not have administrator access.</p>
          <Link to="/" className={styles.primary}>Back to giveaways</Link>
        </div>
      </main>
    );
  }

  return (
    <div className={styles.shell}>
      <nav id="admin-nav" className={`${styles.side} ${open ? styles.sideOpen : ''}`} aria-label="Admin">
        <div className={styles.brand}>
          <img src="/logo-mark.png" alt="" width="30" height="30" /> VELOOP Admin
        </div>
        {PAGES.map(([path, label, Icon]) => (
          <NavLink key={label} to={`/admin${path ? `/${path}` : ''}`} end={!path}>
            <Icon size={16} aria-hidden="true" /> {label}
          </NavLink>
        ))}
      </nav>

      <div className={styles.main}>
        <header className={styles.top}>
          <button type="button" className={styles.menuBtn} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="admin-nav" aria-label="Toggle admin menu">
            <Menu size={18} />
          </button>
          <div className={styles.topRight}>
            <Link to="/">View customer site</Link>
            <span>{user.id}</span>
            <button type="button" className={styles.btn} onClick={() => { logout(); navigate('/admin/login'); }}>Log out</button>
          </div>
        </header>

        <main className={styles.content}>
          <Routes>
            {PAGES.map(([path, label, , Page, inDemo]) => (
              <Route
                key={label}
                path={path}
                element={useApiMode ? <Page /> : inDemo ? <Sample page={label} /> : <Sample page={label} unavailable />}
              />
            ))}
            <Route path="*" element={<p>This admin page does not exist. <Link to="/admin">Go to the dashboard</Link></p>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default AdminApp;
