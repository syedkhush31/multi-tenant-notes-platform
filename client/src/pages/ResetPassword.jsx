// Opened from the emailed link: /reset-password?token=...
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiFileText } from 'react-icons/fi';
import { api } from '../api/api.js';
import PasswordInput from '../components/PasswordInput.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err.message); // "This reset link is invalid or has expired"
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand"><FiFileText /> Notes Platform</div>
        <h1>Choose a new password</h1>
        {!token ? (
          <>
            <div className="alert alert-error">This reset link is invalid or has expired</div>
            <p className="muted center"><Link to="/forgot-password">Request a new link</Link></p>
          </>
        ) : done ? (
          <>
            <div className="alert alert-ok">Your password was updated.</div>
            <Link className="btn btn-primary full" to="/login">Log in</Link>
          </>
        ) : (
          <>
            {error && (
              <div className="alert alert-error">
                {error} {error.includes('link') && <Link to="/forgot-password">Request a new link</Link>}
              </div>
            )}
            <label>New password
              <PasswordInput required minLength={8} autoComplete="new-password"
                placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label>Confirm new password
              <PasswordInput required minLength={8} autoComplete="new-password"
                value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary full" disabled={busy}>
              {busy ? 'Saving...' : 'Update password'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
