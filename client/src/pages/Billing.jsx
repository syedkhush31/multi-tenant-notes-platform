// Org admin only: current plan, usage, and a simulated upgrade (no real payment).
import { useState } from 'react';
import { FiCheck } from 'react-icons/fi';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SkeletonRows } from '../components/Skeleton.jsx';

const FREE_FEATURES = ['Up to 3 notes per organisation', 'Unlimited team members', 'Search and pin'];
const PRO_FEATURES = ['Unlimited notes', 'Unlimited team members', 'Search and pin'];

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

  if (!org) return <SkeletonRows rows={4} />;
  const isPro = org.plan === 'pro';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Billing</h1>
          <p className="page-sub">{org.name} is on the <strong>{isPro ? 'Pro' : 'Free'}</strong> plan.</p>
        </div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}

      <section className="panel">
        <div className="kv"><span className="muted">Notes used</span>
          <span className="num">{org.noteLimit ? `${org.noteCount} of ${org.noteLimit}` : `${org.noteCount} (unlimited)`}</span></div>
        {org.noteLimit && (
          <div className="bar bar-page" role="progressbar" aria-valuenow={org.noteCount} aria-valuemax={org.noteLimit}>
            <div className="bar-fill" style={{ width: `${Math.min(100, (org.noteCount / org.noteLimit) * 100)}%` }} />
          </div>
        )}
      </section>

      <div className="plans">
        <section className={`plan ${!isPro ? 'current' : ''}`}>
          <div className="plan-head"><h2>Free</h2>{!isPro && <span className="badge">Current plan</span>}</div>
          <div className="price"><span className="num">$0</span> <span className="muted">forever</span></div>
          <ul>{FREE_FEATURES.map((f) => <li key={f}><FiCheck /> {f}</li>)}</ul>
        </section>
        <section className={`plan ${isPro ? 'current' : ''}`}>
          <div className="plan-head"><h2>Pro</h2>{isPro && <span className="badge pro">Current plan</span>}</div>
          <div className="price"><span className="num">$9</span> <span className="muted">per month (simulated)</span></div>
          <ul>{PRO_FEATURES.map((f) => <li key={f}><FiCheck /> {f}</li>)}</ul>
          {!isPro && (
            <button className="btn btn-primary full" onClick={upgrade} disabled={busy}>
              {busy ? 'Upgrading...' : 'Upgrade to Pro'}
            </button>
          )}
        </section>
      </div>
      <p className="muted small">Simulated: no payment is taken. Upgrading only changes the plan in the database.</p>
    </>
  );
}
