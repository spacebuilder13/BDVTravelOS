import { useEffect, useState } from 'react';
import { quotesAPI } from '../../services/api';
import { dayDate } from './fromQuote';

/** Quotes the client accepted. `quotes` is null while they load. */
export function useConfirmed() {
  const [state, setState] = useState({ quotes: null, failed: false });
  useEffect(() => {
    let current = true;
    quotesAPI.list({ status: 'Accepted' })
      .then(r => current && setState({ quotes: r.data || [], failed: false }))
      .catch(() => current && setState({ quotes: [], failed: true }));
    return () => { current = false; };
  }, []);
  return state;
}
export const quoteName = (q) => [q.quote_no, q.client_name, q.destination, dayDate(q.travel_date)].filter(Boolean).join(' · ');
