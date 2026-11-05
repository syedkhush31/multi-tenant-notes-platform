// Admin only: view the plan and "upgrade" (simulated, no real payment).
import { useState } from 'react';
import { FiCheck } from 'react-icons/fi';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Billing() {
  const { org, refreshOrg } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const upgrade = async () => {
    setError('');
    setBusy(true);
    try { await api('/organisation/upgrade', { method: 'POST' }); await refreshOrg(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  if (!org) return <div className="state">Loading...</div>;

  return (
    <>
      <div className="page-head"><h1>Billing</h1></div>
      {error && <div className="alert alert-error">{error}</div>}
      <section className="panel">
        <div className="kv"><span className="muted">Organisation</span><span>{org.name}</span></div>
        <div className="kv"><span className="muted">Current plan</span>
          <span className={`badge ${org.plan}`}>{org.plan === 'pro' ? 'Pro' : 'Free'}</span></div>
        <div className="kv"><span className="muted">Notes used</span>
          <span>{org.noteLimit ? `${org.noteCount} of ${org.noteLimit}` : `${org.noteCount} (unlimited)`}</span></div>
      </section>

      <section className="panel">
        {org.plan === 'free' ? (
          <>
            <h2>Upgrade to Pro</h2>
            <p className="muted">Unlimited notes for your whole organisation.</p>
            <button className="btn btn-primary" onClick={upgrade} disabled={busy}>
              {busy ? 'Upgrading...' : 'Upgrade to Pro'}
            </button>
            <p className="muted small">Simulated: no payment is taken. This only changes the plan in the database.</p>
          </>
        ) : (
          <p className="ok-line"><FiCheck /> You are on Pro: unlimited notes.</p>
        )}
      </section>
    </>
  );
}
