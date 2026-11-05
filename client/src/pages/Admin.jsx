// Platform admin page (only for platform admins; the backend enforces this too).
// Shows platform-wide stats, every organisation (metadata and counts only; there
// is deliberately NO way to see anyone's notes here) and the audit log.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SkeletonRows } from '../components/Skeleton.jsx';

const fmt = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' });

export default function Admin() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, o, l] = await Promise.all([
        api('/admin/stats'), api('/admin/organisations'), api('/admin/audit-log'),
      ]);
      setStats(s); setOrgs(o); setLog(l); setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Run a change, then reload everything (stats and audit log change too).
  const act = async (fn) => {
    setError('');
    try { await fn(); await load(); } catch (err) { setError(err.message); }
  };

  const setPlan = (org, plan) =>
    act(() => api(`/admin/organisations/${org.id}/plan`, { method: 'PATCH', body: { plan } }));

  const toggleSuspend = (org) => {
    const suspend = org.status !== 'suspended';
    const question = suspend
      ? `Suspend "${org.name}"? All of its users will be blocked immediately.`
      : `Unsuspend "${org.name}"?`;
    if (window.confirm(question)) {
      act(() => api(`/admin/organisations/${org.id}/suspend`, { method: 'PATCH', body: { suspended: suspend } }));
    }
  };

  if (loading) return <SkeletonRows rows={6} />;
  if (loadError) {
    return (
      <div className="state">
        <p>Could not load admin data: {loadError}</p>
        <button className="btn" onClick={load}>Try again</button>
      </div>
    );
  }

  return (
    <>
      <div className="page-head"><div><h1>Platform admin</h1><p className="page-sub">Counts and settings only. Notes are never shown here.</p></div></div>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="stats">
        <Stat label="Organisations" value={stats.organisations} />
        <Stat label="Users" value={stats.users} />
        <Stat label="Notes" value={stats.notes} />
        <Stat label="Free / Pro" value={`${stats.freeOrganisations} / ${stats.proOrganisations}`} />
      </div>

      <h2 className="section-title">Organisations</h2>
      <section className="panel table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Plan</th><th>Users</th><th>Notes</th><th>Status</th><th>Created</th><th></th></tr>
          </thead>
          <tbody>
            {orgs.map((o) => (
              <tr key={o.id}>
                <td>{o.name}</td>
                <td>
                  <select value={o.plan} aria-label={`Plan for ${o.name}`} onChange={(e) => setPlan(o, e.target.value)}>
                    <option value="free">Free</option>
                    <option value="pro">Pro</option>
                  </select>
                </td>
                <td>{o.user_count}</td>
                <td>{o.note_count}</td>
                <td><span className={`badge ${o.status === 'suspended' ? 'suspended' : ''}`}>{o.status === 'suspended' ? 'Suspended' : 'Active'}</span></td>
                <td className="nowrap">{fmtDate(o.created_at)}</td>
                <td className="right">
                  {/* The platform admin's own organisation can't be suspended (the backend refuses it too). */}
                  {o.id === user.tenantId ? (
                    <span className="muted small">Your organisation</span>
                  ) : (
                    <button className="btn btn-sm" onClick={() => toggleSuspend(o)}>
                      {o.status === 'suspended' ? 'Unsuspend' : 'Suspend'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <h2 className="section-title">Audit log</h2>
      <section className="panel table-wrap">
        {log.length === 0 ? (
          <div className="state">No platform-admin actions yet.</div>
        ) : (
          <table>
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Organisation</th><th>Details</th></tr></thead>
            <tbody>
              {log.map((e) => (
                <tr key={e.id}>
                  <td className="nowrap">{fmt(e.created_at)}</td>
                  <td>{e.admin_email}</td>
                  <td>{e.action.replace('_', ' ')}</td>
                  <td>{e.organisation_name || '(deleted)'}</td>
                  <td className="muted">{e.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
