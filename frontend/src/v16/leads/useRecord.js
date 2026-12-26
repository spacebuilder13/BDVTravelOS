import { useCallback, useEffect, useState } from 'react';

/** Loads a page's record. `fetcher` must be stable; a 404 is "missing", anything else "failed". */
export function useRecord(fetcher) {
  const [state, setState] = useState({ data: null, status: 'loading' });
  const load = useCallback(() => {
    let current = true;
    setState({ data: null, status: 'loading' });
    fetcher()
      .then(data => current && setState({ data, status: 'ready' }))
      .catch(e => current && setState({ data: null, status: e.response?.status === 404 ? 'missing' : 'failed' }));
    return () => { current = false; };
  }, [fetcher]);
  useEffect(() => load(), [load]);
  const update = (changes) => setState(s => ({ ...s, data: { ...s.data, ...changes } }));
  /** Reads the record again without clearing the page, so the reader keeps their place. */
  const refresh = () => fetcher().then(data => setState({ data, status: 'ready' })).catch(() => { load(); });
  return { ...state, update, reload: load, refresh };
}
