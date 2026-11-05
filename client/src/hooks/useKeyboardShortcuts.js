// Global keyboard shortcuts for the notes page:
//   Ctrl/Cmd + K  -> focus the search box
//   N             -> new note (only when you are NOT typing in a field)
// (Esc closes modals and the mobile drawer; those components handle it themselves.)
import { useEffect } from 'react';

export default function useKeyboardShortcuts({ onSearch, onNew }) {
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onSearch();
        return;
      }
      const el = document.activeElement;
      const typing = el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        onNew();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onSearch, onNew]);
}
