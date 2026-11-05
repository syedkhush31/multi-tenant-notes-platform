// "Forgot password?" page: asks for an email and always shows the same message,
// whether or not an account exists (so emails can't be discovered).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { api } from '../api/api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // The server answers with the same message for every email.
      await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setMessage('If an account exists, a reset link has been sent');
    } catch (err) {
      setError(err.message); // e.g. "Too many attempts. Try again in 15 minutes."
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div>
          <h1>Forgot your password?</h1>
          <p className="muted">Enter your email and we will send you a link to choose a new one.</p>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-ok"><FiCheckCircle /><span>{message}</span></div>}
        <label>Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary full" disabled={busy}>
          {busy ? 'Sending...' : 'Send reset link'}
        </button>
        <p className="muted center"><Link to="/login">Back to log in</Link></p>
      </form>
    </AuthLayout>
  );
}
