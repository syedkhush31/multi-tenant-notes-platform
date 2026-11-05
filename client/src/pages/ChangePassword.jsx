// Change password page. Used in two places:
//   /change-password  - any logged-in user (inside the sidebar layout)
//   /set-password     - FORCED: an admin created this account with a temporary
//                       password, so this is the only page the user can use.
import { useState } from 'react';
import { FiCheckCircle } from 'react-icons/fi';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function ChangePassword({ forced = false }) {
  const { refreshUser, logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setDone(false);
    if (next !== confirm) return setError('New passwords do not match');
    setBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      setDone(true);
      setCurrent(''); setNext(''); setConfirm('');
      await refreshUser(); // clears mustChangePassword, so the app unlocks
    } catch (err) {
      setError(err.message); // e.g. "Current password is incorrect"
    } finally {
      setBusy(false);
    }
  };

  const fields = (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {done && !forced && <div className="alert alert-ok"><FiCheckCircle /><span>Password changed.</span></div>}
      <label>{forced ? 'Temporary password' : 'Current password'}
        <PasswordInput required value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
      </label>
      <label>New password
        <PasswordInput required minLength={8} value={next} placeholder="At least 8 characters"
          onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
      </label>
      <label>Confirm new password
        <PasswordInput required minLength={8} value={confirm}
          onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </label>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Saving...' : forced ? 'Set password and continue' : 'Change password'}
      </button>
    </>
  );

  if (forced) {
    return (
      <AuthLayout>
        <form className="auth-form" onSubmit={submit}>
          <div>
            <h1>Set a new password</h1>
            <p className="muted">An administrator gave you a temporary password. Choose your own to continue.</p>
          </div>
          {fields}
          <button type="button" className="btn" onClick={logout}>Log out</button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <>
      <div className="page-head"><div><h1>Change password</h1><p className="page-sub">Use at least 8 characters.</p></div></div>
      <form className="panel form-panel" onSubmit={submit}>{fields}</form>
    </>
  );
}
