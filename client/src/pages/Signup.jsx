// Sign up creates a NEW organisation and makes this user its Admin.
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Signup() {
  const { user, signup } = useAuth();
  const [form, setForm] = useState({ organisationName: '', name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signup(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div>
          <h1>Create your organisation</h1>
          <p className="muted">You will be its admin. Free for up to 3 notes.</p>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <label>Organisation name
          <input required maxLength={100} value={form.organisationName} onChange={set('organisationName')} />
        </label>
        <label>Your name
          <input required maxLength={100} autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label>Email
          <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label>Password
          <PasswordInput required minLength={8} autoComplete="new-password"
            placeholder="At least 8 characters" value={form.password} onChange={set('password')} />
        </label>
        <button type="submit" className="btn btn-primary full" disabled={busy}>
          {busy ? 'Creating...' : 'Sign up'}
        </button>
        <p className="muted center">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </AuthLayout>
  );
}
