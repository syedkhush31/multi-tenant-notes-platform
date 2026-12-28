// Split layout for login / signup / forgot / reset / set-password pages:
// the form on one side, a short value statement + a small static product preview
// on the other (hidden on small screens).
import { BRAND } from '../brand.js';
import Logo from './Logo.jsx';
import Avatar from './Avatar.jsx';

const PREVIEW_NOTES = [
  { title: 'Spring launch: what is left', text: 'Pricing page copy is approved. Waiting on two product photos.', who: 'Sara Haddad', time: '2h ago', pinned: true },
  { title: 'Call with Najd Coffee', text: 'They want one invoice per branch and a monthly summary.', who: 'Omar Farouk', time: 'yesterday' },
  { title: 'Interview questions, designer role', text: 'Ask for one project that went wrong and what changed after.', who: 'Lina Aziz', time: '3 days ago' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="auth-split">
      <div className="auth-side">
        <div className="auth-form-wrap">
          <div className="brand"><Logo size={30} /><span>{BRAND}</span></div>
          {children}
        </div>
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <div className="aside-inner">
          <h2 className="aside-title">Keep what the team knows in one place.</h2>
          <p className="aside-text">
            Meeting notes, decisions and checklists that everyone in your organisation can find, and nobody outside it can see.
          </p>
          <div className="sheets">
            {PREVIEW_NOTES.map((n) => (
              <div key={n.title} className={`sheet ${n.pinned ? 'pinned' : ''}`}>
                <div className="sheet-title">{n.title}</div>
                <div className="sheet-text">{n.text}</div>
                <div className="sheet-meta"><Avatar name={n.who} />{n.who}, {n.time}</div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
