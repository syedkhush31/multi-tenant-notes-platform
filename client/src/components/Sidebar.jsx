// Left sidebar: organisation name, plan badge, note usage, navigation, and user menu.
// On mobile it becomes a slide-in drawer opened from the top bar.
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { FiFileText, FiUsers, FiCreditCard, FiShield, FiLock, FiLogOut, FiMenu, FiX } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';

export default function Sidebar() {
  const { user, org, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // mobile drawer
  const isAdmin = user.role === 'admin';
  const close = () => setOpen(false);

  // Usage text like "2 of 3 notes used" (Pro has no limit).
  const usage = org
    ? org.noteLimit
      ? `${org.noteCount} of ${org.noteLimit} notes used`
      : `${org.noteCount} notes`
    : '';
  const percent = org?.noteLimit ? Math.min(100, (org.noteCount / org.noteLimit) * 100) : 0;

  return (
    <>
      {/* Mobile top bar (hidden on desktop via CSS) */}
      <header className="topbar">
        <button className="icon-btn" aria-label="Open menu" onClick={() => setOpen(true)}><FiMenu /></button>
        <strong>{org?.name || 'Notes'}</strong>
      </header>
      {open && <div className="backdrop" onClick={close} />}

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-head">
          <div className="org-row">
            <span className="org-name">{org?.name || '...'}</span>
            {org && <span className={`badge ${org.plan}`}>{org.plan === 'pro' ? 'Pro' : 'Free'}</span>}
          </div>
          <button className="icon-btn mobile-only" aria-label="Close menu" onClick={close}><FiX /></button>
        </div>

        {org && (
          <div className="usage">
            <div className="usage-text">{usage}</div>
            {org.noteLimit && (
              <div className="bar"><div className="bar-fill" style={{ width: `${percent}%` }} /></div>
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
          <NavLink to="/" end onClick={close}><FiFileText /> Notes</NavLink>
          {isAdmin && <NavLink to="/team" onClick={close}><FiUsers /> Team</NavLink>}
          {user.isPlatformAdmin && <NavLink to="/admin" onClick={close}><FiShield /> Platform admin</NavLink>}
          {isAdmin && <NavLink to="/billing" onClick={close}><FiCreditCard /> Billing</NavLink>}
          <NavLink to="/change-password" onClick={close}><FiLock /> Password</NavLink>
        </nav>

        <div className="sidebar-foot">
          <div className="me">
            <div className="me-name">{user.name}</div>
            <div className="me-role">{isAdmin ? 'Admin' : 'Member'}</div>
          </div>
          <button className="icon-btn" aria-label="Log out" title="Log out" onClick={logout}><FiLogOut /></button>
        </div>
      </aside>
    </>
  );
}
