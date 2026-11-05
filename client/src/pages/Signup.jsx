// Sign up creates a NEW organisation and makes this user its Admin.
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FiFileText } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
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
      navigate('/');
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
        <h1>Create your organisation</h1>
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
    </div>
  );
}
