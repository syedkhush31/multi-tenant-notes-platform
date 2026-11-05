// One note: title, 3-line preview, author avatar + name, relative time.
// React escapes text by default, so note content is safe from XSS.
// Edit/pin/delete buttons are hidden when the user can't change the note. This is
// only a convenience: the backend returns 403 anyway.
import { FiBookmark, FiEdit2, FiTrash2 } from 'react-icons/fi';
import Avatar from './Avatar.jsx';
import { timeAgo } from '../utils/format.js';

export default function NoteCard({ note, user, onPin, onEdit, onDelete }) {
  // Same rule as the backend: org admin, or the note's author.
  const canChange = user.role === 'admin' || note.created_by === user.id;

  return (
    <article className={`note ${note.is_pinned ? 'pinned' : ''}`}>
      <h3 className="note-title">{note.title}</h3>
      <p className="note-body">{note.content || <span className="muted">No content</span>}</p>
      <div className="note-foot">
        <div className="note-meta">
          <Avatar name={note.author_name} />
          <span className="author" title={note.author_name}>{note.author_name}</span>
          <span className="dot" aria-hidden="true">·</span>
          <time dateTime={note.updated_at} title={new Date(note.updated_at).toLocaleString()}>{timeAgo(note.updated_at)}</time>
        </div>
        {canChange && (
          <div className="note-actions">
            <button className={`icon-btn ${note.is_pinned ? 'active' : ''}`} title={note.is_pinned ? 'Unpin' : 'Pin'}
              aria-label={note.is_pinned ? 'Unpin' : 'Pin'} onClick={() => onPin(note)}><FiBookmark /></button>
            <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => onEdit(note)}><FiEdit2 /></button>
            <button className="icon-btn" title="Delete" aria-label="Delete" onClick={() => onDelete(note)}><FiTrash2 /></button>
          </div>
        )}
      </div>
    </article>
  );
}
