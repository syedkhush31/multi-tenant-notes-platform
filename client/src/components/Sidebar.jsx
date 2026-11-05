// Left sidebar (always dark): brand, organisation + plan, note usage, navigation,
// theme toggle and user menu. On mobile it becomes a slide-in drawer (Esc closes it).
import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FiFileText, FiUsers, FiCreditCard, FiShield, FiLock, FiLogOut, FiMenu, FiX, FiSun, FiMoon,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { BRAND } from '../brand.js';
import Logo from './Logo.jsx';
import Avatar from './Avatar.jsx';

export default function Sidebar() {
  const { user, org, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // mobile drawer
  const isAdmin = user.role === 'admin';
  const close = () => setOpen(false);

  // Esc closes the drawer.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const percent = org?.noteLimit ? Math.min(100, (org.noteCount / org.noteLimit) * 100) : 0;

  return (
    <>
      {/* Mobile top bar (hidden on desktop via CSS) */}
      <header className="topbar">
        <button className="icon-btn" aria-label="Open menu" onClick={() => setOpen(true)}><FiMenu /></button>
        <Logo size={20} />
        <strong>{BRAND}</strong>
      </header>
      {open && <div className="backdrop" onClick={close} />}

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-head">
          <div className="brand-row"><Logo size={24} /><span className="brand-name">{BRAND}</span></div>
          <button className="icon-btn mobile-only" aria-label="Close menu" onClick={close}><FiX /></button>
        </div>

        {org && (
          <div className="org-card">
            <div className="org-row">
              <span className="org-name" title={org.name}>{org.name}</span>
              <span className={`badge ${org.plan}`}>{org.plan === 'pro' ? 'Pro' : 'Free'}</span>
            </div>
            <div className="usage-text">
              <span className="num">{org.noteCount}</span>
              {org.noteLimit ? <> of <span className="num">{org.noteLimit}</span> notes used</> : ' notes'}
            </div>
            {org.noteLimit && (
              <div className="bar" role="progressbar" aria-valuenow={org.noteCount} aria-valuemax={org.noteLimit}>
                <div className="bar-fill" style={{ width: `${percent}%` }} />
              </div>
            )}
            {org.plan === 'free' && isAdmin && (
              <button className="btn btn-primary btn-sm full" onClick={() => { close(); navigate('/billing'); }}>
                Upgrade to Pro
              </button>
            )}
            {org.plan === 'free' && !isAdmin && <div className="hint">Ask an admin to upgrade.</div>}
          </div>
        )}

        <nav className="nav">
          <div className="nav-label">Workspace</div>
          <NavLink to="/" end onClick={close}><FiFileText /> Notes</NavLink>
          {isAdmin && <NavLink to="/team" onClick={close}><FiUsers /> Team</NavLink>}
          {isAdmin && <NavLink to="/billing" onClick={close}><FiCreditCard /> Billing</NavLink>}
          {user.isPlatformAdmin && <div className="nav-label">Platform</div>}
          {user.isPlatformAdmin && <NavLink to="/admin" onClick={close}><FiShield /> Platform admin</NavLink>}
          <div className="nav-label">Account</div>
          <NavLink to="/change-password" onClick={close}><FiLock /> Password</NavLink>
        </nav>

        <div className="sidebar-foot">
          <Avatar name={user.name} size={28} />
          <div className="me">
            <div className="me-name">{user.name}</div>
            <div className="me-role">{user.isPlatformAdmin ? 'Platform admin' : isAdmin ? 'Admin' : 'Member'}</div>
          </div>
          <button className="icon-btn" onClick={toggle}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            {theme === 'dark' ? <FiSun /> : <FiMoon />}
          </button>
          <button className="icon-btn" aria-label="Log out" title="Log out" onClick={logout}><FiLogOut /></button>
        </div>
      </aside>
    </>
  );
}
