// Main page: list, search, create, edit, pin and delete notes.
// Handles loading, empty and error states.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus, FiSearch, FiFileText } from 'react-icons/fi';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import NoteCard from '../components/NoteCard.jsx';
import NoteForm from '../components/NoteForm.jsx';

export default function Notes() {
  const { user, refreshOrg } = useAuth();
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new note, note = edit
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(''); // failed to load the list
  const [actionError, setActionError] = useState(''); // failed to save/delete (e.g. plan limit)

  const load = useCallback(async () => {
    try {
      setNotes(await api(`/notes?search=${encodeURIComponent(search)}`));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  // Debounce: wait 300ms after typing stops before searching.
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  // Run an API action, then refresh the list and the sidebar usage.
  const run = async (fn) => {
    setActionError('');
    try {
      await fn();
      await Promise.all([load(), refreshOrg()]);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const save = (data) => {
    const isEdit = !!editing.id;
    setEditing(null);
    run(() => (isEdit
      ? api(`/notes/${editing.id}`, { method: 'PUT', body: data })
      : api('/notes', { method: 'POST', body: data })));
  };

  const remove = (note) => {
    if (window.confirm(`Delete "${note.title}"?`)) run(() => api(`/notes/${note.id}`, { method: 'DELETE' }));
  };

  return (
    <>
      <div className="page-head">
        <h1>Notes</h1>
        <button className="btn btn-primary" onClick={() => setEditing({})}><FiPlus /> New note</button>
      </div>

      <div className="search">
        <FiSearch />
        <input placeholder="Search notes" aria-label="Search notes" value={search}
          onChange={(e) => setSearch(e.target.value)} />
      </div>

      {actionError && (
        <div className="alert alert-error">
          {actionError}{' '}
          {user.role === 'admin' && actionError.includes('Free plan') && <Link to="/billing">Upgrade</Link>}
        </div>
      )}

      {loading ? (
        <div className="grid">{[1, 2, 3].map((i) => <div key={i} className="note skeleton" />)}</div>
      ) : loadError ? (
        <div className="state">
          <p>Could not load notes: {loadError}</p>
          <button className="btn" onClick={load}>Try again</button>
        </div>
      ) : notes.length === 0 ? (
        <div className="state">
          <FiFileText className="state-icon" />
          <p>{search ? `No notes match "${search}".` : 'No notes yet. Create your first one.'}</p>
          {!search && <button className="btn btn-primary" onClick={() => setEditing({})}><FiPlus /> New note</button>}
        </div>
      ) : (
        <div className="grid">
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} user={user}
              onPin={(x) => run(() => api(`/notes/${x.id}/pin`, { method: 'PATCH' }))}
              onEdit={setEditing}
              onDelete={remove} />
          ))}
        </div>
      )}

      {editing && <NoteForm note={editing.id ? editing : null} onSave={save} onCancel={() => setEditing(null)} />}
    </>
  );
}
