import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { toRequest } from './draft';

/**
 * The server works out every amount, so the sheet and a later quote can't disagree.
 * `price` is only set for a sheet with nothing left to fix. `workings` are the sums behind each row, for staff.
 */
export function usePrice(draft) {
  const { request, problems } = useMemo(() => toRequest(draft), [draft]);
  const body = JSON.stringify(request);
  const [state, setState] = useState({ body: '', data: null, failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(() => {
      api.post('/pricing/calculate', JSON.parse(body), { signal: stop.signal })
        .then(r => setState({ body, data: r.data, failed: false }))
        .catch(() => { if (!stop.signal.aborted) setState({ body, data: null, failed: true }); });
    }, 250);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [body, attempt]);
  const fresh = state.body === body;
  const all = [...problems, ...((fresh && state.data?.problems) || [])];
  return {
    working: !fresh, failed: fresh && state.failed, problems: [...new Set(all)], retry: () => setAttempt(n => n + 1),
    price: fresh && !all.length && state.data?.ready ? state.data : null,
    workings: state.data?.workings || null,
  };
}
