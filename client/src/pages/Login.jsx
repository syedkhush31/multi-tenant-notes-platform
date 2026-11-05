import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FiFileText } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in (or just logged in): platform admins go to their Admin page.
  if (user) return <Navigate to={user.isPlatformAdmin ? '/admin' : '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password); // the redirect above happens once user is set
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="brand"><FiFileText /> Notes Platform</div>
        <h1>Log in</h1>
        {error && <div className="alert alert-error">{error}</div>}
        <label>Email
          <input type="email" required autoComplete="email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Password
          <PasswordInput required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <button type="submit" className="btn btn-primary full" disabled={busy}>
          {busy ? 'Logging in...' : 'Log in'}
        </button>
        <p className="muted center"><Link to="/forgot-password">Forgot password?</Link></p>
        <p className="muted center">New here? <Link to="/signup">Create an organisation</Link></p>
      </form>
    </div>
  );
}
