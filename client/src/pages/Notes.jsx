// Main page: search, create, edit, pin and delete notes.
// Pinned notes get their own section. Handles loading (skeletons), empty and error states.
// Shortcuts: Ctrl/Cmd+K = search, N = new note, Esc = close the dialog.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPlus, FiSearch, FiFileText, FiAlertCircle } from 'react-icons/fi';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts.js';
import { modKeyLabel } from '../utils/format.js';
import NoteCard from '../components/NoteCard.jsx';
import NoteForm from '../components/NoteForm.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { SkeletonGrid } from '../components/Skeleton.jsx';

export default function Notes() {
  const { user, refreshOrg } = useAuth();
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new note, note = edit
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(''); // failed to load the list
  const [actionError, setActionError] = useState(''); // failed to save/delete (e.g. plan limit)
  const searchRef = useRef(null);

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

  const focusSearch = useCallback(() => searchRef.current?.focus(), []);
  const openNew = useCallback(() => setEditing({}), []);
  const closeForm = useCallback(() => setEditing(null), []);
  useKeyboardShortcuts({ onSearch: focusSearch, onNew: openNew });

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
    const id = editing.id;
    setEditing(null);
    run(() => (isEdit
      ? api(`/notes/${id}`, { method: 'PUT', body: data })
      : api('/notes', { method: 'POST', body: data })));
  };

  const remove = (note) => {
    if (window.confirm(`Delete "${note.title}"?`)) run(() => api(`/notes/${note.id}`, { method: 'DELETE' }));
  };

  const pinned = notes.filter((n) => n.is_pinned);
  const others = notes.filter((n) => !n.is_pinned);
  const card = (n) => (
    <NoteCard key={n.id} note={n} user={user}
      onPin={(x) => run(() => api(`/notes/${x.id}/pin`, { method: 'PATCH' }))}
      onEdit={setEditing}
      onDelete={remove} />
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Notes</h1>
          {!loading && !loadError && <p className="page-sub"><span className="num">{notes.length}</span> {notes.length === 1 ? 'note' : 'notes'}</p>}
        </div>
        <button className="btn btn-primary" onClick={openNew}><FiPlus /> New note <kbd className="kbd on-accent">N</kbd></button>
      </div>

      <div className="search">
        <FiSearch className="search-icon" />
        <input ref={searchRef} placeholder="Search notes" aria-label="Search notes" value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <kbd className="kbd search-hint">{modKeyLabel} K</kbd>
      </div>

      {actionError && (
        <div className="alert alert-error">
          <FiAlertCircle />
          <span>
            {actionError}{' '}
            {user.role === 'admin' && actionError.includes('Free plan') && <Link to="/billing">Upgrade</Link>}
          </span>
        </div>
      )}

      {loading ? (
        <SkeletonGrid />
      ) : loadError ? (
        <EmptyState icon={FiAlertCircle} action={<button className="btn" onClick={load}>Try again</button>}>
          Could not load notes: {loadError}
        </EmptyState>
      ) : notes.length === 0 ? (
        <EmptyState icon={FiFileText}
          action={!search && <button className="btn btn-primary" onClick={openNew}><FiPlus /> New note</button>}>
          {search ? `No notes match "${search}". Try a different word.` : 'No notes yet. Create your first note to get started.'}
        </EmptyState>
      ) : (
        <>
          {pinned.length > 0 && (
            <section>
              <h2 className="section-label">Pinned <span className="num">{pinned.length}</span></h2>
              <div className="grid">{pinned.map(card)}</div>
            </section>
          )}
          {others.length > 0 && (
            <section>
              <h2 className="section-label">{pinned.length > 0 ? 'All notes' : 'Recent'} <span className="num">{others.length}</span></h2>
              <div className="grid">{others.map(card)}</div>
            </section>
          )}
        </>
      )}

      {editing && <NoteForm note={editing.id ? editing : null} onSave={save} onCancel={closeForm} />}
    </>
  );
}
