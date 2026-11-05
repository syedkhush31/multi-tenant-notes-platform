// Admin only: see the team, add users, change roles.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import Avatar from '../components/Avatar.jsx';
import { SkeletonRows } from '../components/Skeleton.jsx';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'member' };

export default function Team() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try { setUsers(await api('/users')); setLoadError(''); }
    catch (e) { setLoadError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setError(''); setMessage('');
    try {
      await api('/users', { method: 'POST', body: form });
      setForm(EMPTY_FORM);
      setMessage('User added. Share the temporary password with them securely. They must set their own at first login.');
      load();
    } catch (err) { setError(err.message); }
  };

  const changeRole = async (u, role) => {
    setError(''); setMessage('');
    try { await api(`/users/${u.id}/role`, { method: 'PATCH', body: { role } }); load(); }
    catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Team</h1><p className="page-sub"><span className="num">{users.length}</span> {users.length === 1 ? 'member' : 'members'} in your organisation</p></div></div>
      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-ok">{message}</div>}

      <section className="panel">
        <h2>Add a user</h2>
        <form className="inline-form" onSubmit={add}>
          {/* autoComplete stops the browser from filling in the logged-in admin's own
              saved email/password into this "add a new user" form. */}
          <label>Name<input required autoComplete="off" value={form.name} onChange={set('name')} /></label>
          <label>Email
            <input type="email" required autoComplete="off" value={form.email} onChange={set('email')} />
          </label>
          <label>Temporary password
            <PasswordInput required minLength={8} autoComplete="new-password"
              value={form.password} onChange={set('password')} />
          </label>
          <label>Role
            <select value={form.role} onChange={set('role')}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <button type="submit" className="btn btn-primary">Add user</button>
        </form>
      </section>

      <section className="panel table-wrap">
        {loading ? <SkeletonRows />
          : loadError ? (
            <div className="state"><p>Could not load team: {loadError}</p><button className="btn" onClick={load}>Try again</button></div>
          ) : (
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="person"><Avatar name={u.name} />{u.name}{u.id === me.id && <span className="muted"> (you)</span>}</span></td>
                    <td>{u.email}</td>
                    <td>
                      <select value={u.role} aria-label={`Role for ${u.name}`} onChange={(e) => changeRole(u, e.target.value)}>
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </section>
    </>
  );
}
