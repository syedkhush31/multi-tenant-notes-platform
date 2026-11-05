// One note in the grid. React escapes text by default, so note content is safe from XSS.
import { FiBookmark, FiEdit2, FiTrash2 } from 'react-icons/fi';

export default function NoteCard({ note, onPin, onEdit, onDelete }) {
  const date = new Date(note.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <article className={`note ${note.is_pinned ? 'pinned' : ''}`}>
      <div className="note-top">
        <h3>{note.title}</h3>
        {note.is_pinned ? <FiBookmark className="pin-mark" aria-label="Pinned" /> : null}
      </div>
      <p className="note-body">{note.content || <span className="muted">No content</span>}</p>
      <div className="note-foot">
        <span className="muted">{date}</span>
        <div className="note-actions">
          <button className="icon-btn" title={note.is_pinned ? 'Unpin' : 'Pin'} aria-label={note.is_pinned ? 'Unpin' : 'Pin'}
            onClick={() => onPin(note)}><FiBookmark /></button>
          <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => onEdit(note)}><FiEdit2 /></button>
          <button className="icon-btn" title="Delete" aria-label="Delete" onClick={() => onDelete(note)}><FiTrash2 /></button>
        </div>
      </div>
    </article>
  );
}
