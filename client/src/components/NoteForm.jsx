// Form used for both creating and editing a note. Shown as a modal dialog (Esc closes it).
import { useEffect, useState } from 'react';
import { FiX } from 'react-icons/fi';

export default function NoteForm({ note, onSave, onCancel }) {
  const [title, setTitle] = useState(note?.title || '');
  const [content, setContent] = useState(note?.content || '');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const submit = (e) => {
    e.preventDefault();
    onSave({ title, content });
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal" role="dialog" aria-modal="true" aria-label={note ? 'Edit note' : 'New note'}
        onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{note ? 'Edit note' : 'New note'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onCancel}><FiX /></button>
        </div>
        <label>Title
          <input required maxLength={200} autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>Content
          <textarea rows={8} value={content} onChange={(e) => setContent(e.target.value)} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}
