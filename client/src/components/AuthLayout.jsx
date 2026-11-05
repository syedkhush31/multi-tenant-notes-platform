// Split layout for login / signup / forgot / reset / set-password pages:
// the form on one side, a short value statement + a small static product preview
// on the other (hidden on small screens).
import { FiBookmark, FiCheck } from 'react-icons/fi';
import { BRAND } from '../brand.js';
import Logo from './Logo.jsx';

const PREVIEW_NOTES = [
  { title: 'Q3 roadmap', text: 'Ship billing, fix onboarding emails, plan the launch.', who: 'AA', time: '2h ago', pinned: true },
  { title: 'Customer call', text: 'Asked for CSV export and single sign-on.', who: 'BM', time: '1d ago' },
  { title: 'Hiring plan', text: 'Two engineers and one designer this year.', who: 'AA', time: '3d ago' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="auth-split">
      <div className="auth-side">
        <div className="auth-form-wrap">
          <div className="brand"><Logo size={24} /><span>{BRAND}</span></div>
          {children}
        </div>
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <div className="aside-inner">
          <h2 className="aside-title">Notes your whole team can trust.</h2>
          <p className="aside-text">
            A private workspace for every organisation. Members edit their own notes, admins keep things
            tidy, and nobody outside your team can ever see a word.
          </p>
          <ul className="aside-points">
            <li><FiCheck /> Strict isolation between organisations</li>
            <li><FiCheck /> Pin, search and share in seconds</li>
            <li><FiCheck /> Free for small teams, Pro when you grow</li>
          </ul>

          <div className="mini-app">
            <div className="mini-bar"><Logo size={14} /> <span>Notes</span></div>
            {PREVIEW_NOTES.map((n) => (
              <div key={n.title} className={`mini-note ${n.pinned ? 'pinned' : ''}`}>
                <div className="mini-title">{n.title}{n.pinned && <FiBookmark className="mini-pin" />}</div>
                <div className="mini-text">{n.text}</div>
                <div className="mini-meta"><span className="mini-avatar">{n.who}</span>{n.time}</div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
