import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

// Set only on the public demo site; without them the demo button is not shown.
const DEMO = { email: import.meta.env.VITE_DEMO_EMAIL, password: import.meta.env.VITE_DEMO_PASSWORD };

export default function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in (or just logged in): platform admins go to their Admin page.
  if (user) return <Navigate to={user.isPlatformAdmin ? '/admin' : '/'} replace />;

  const signIn = async ({ email, password }) => {
    setError('');
    setBusy(true);
    try {
      await login(email, password); // the redirect above happens once user is set
    } catch (err) {
      setError(err.message); // includes "Too many attempts. Try again in 15 minutes."
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={(e) => { e.preventDefault(); signIn(form); }}>
        <div>
          <h1>Log in</h1>
          <p className="muted">Welcome back. Enter your details to continue.</p>
        </div>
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
        {DEMO.email && (
          <div className="demo-box">
            <p>Just looking? Open the notes of a small design studio.</p>
            <button type="button" className="btn full" disabled={busy} onClick={() => signIn(DEMO)}>Open the demo workspace</button>
          </div>
        )}
      </form>
    </AuthLayout>
  );
}
