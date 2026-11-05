// Opened from the emailed link: /reset-password?token=...
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { api } from '../api/api.js';
import AuthLayout from '../components/AuthLayout.jsx';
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
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <h1>Choose a new password</h1>
        {!token ? (
          <>
            <div className="alert alert-error"><FiAlertCircle /><span>This reset link is invalid or has expired</span></div>
            <Link className="btn full" to="/forgot-password">Request a new link</Link>
          </>
        ) : done ? (
          <>
            <div className="alert alert-ok"><FiCheckCircle /><span>Your password was updated.</span></div>
            <Link className="btn btn-primary full" to="/login">Log in</Link>
          </>
        ) : (
          <>
            {error && (
              <div className="alert alert-error">
                <FiAlertCircle />
                <span>{error} {error.includes('link') && <Link to="/forgot-password">Request a new link</Link>}</span>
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
    </AuthLayout>
  );
}
