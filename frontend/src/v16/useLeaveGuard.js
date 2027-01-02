import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Holds page links, the menu and closing the tab while there is unsaved work.
 * `next` is the held action; run it to leave, or `stay` to forget it. `leave(action)` asks first when needed.
 */
export function useLeaveGuard(dirty) {
  const navigate = useNavigate();
  const [next, setNext] = useState(null);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    // The menu and page links would otherwise leave at once and drop the changes.
    const hold = (e) => {
      const link = e.target.closest?.('a[href^="/"]');
      if (!link || link.target || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      setNext(() => () => navigate(link.getAttribute('href')));
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', hold, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', hold, true);
    };
  }, [dirty, navigate]);
  return { next, stay: () => setNext(null), leave: (action) => { if (dirty) setNext(() => action); else action(); } };
}
