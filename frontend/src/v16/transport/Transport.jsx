import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { enquiriesAPI, quotesAPI, transportAPI } from '../../services/api';
import { indiaToday } from '../dashboard/days';
import { shortDate } from '../leads/format';
import { PageHead, PageState, Tabs, Tag } from '../leads/parts';
import BookingForm from './BookingForm';
import { KINDS, STATUS_TONES, kindOf } from './kinds';

const LIMIT = 200; // the most bookings the server sends
const TYPES = [{ id: '', name: 'All' }, ...KINDS];
const when = (b) => `${b.dep_date || ''} ${b.dep_time || ''}`;

/** What is still to come first, soonest at the top, then past departures, latest first. */
function inOrder(bookings) {
  const today = indiaToday();
  const isPast = (b) => (b.dep_date || '') < today;
  return [
    ...bookings.filter(b => !isPast(b)).sort((a, b) => when(a).localeCompare(when(b))),
    ...bookings.filter(isPast).sort((a, b) => when(b).localeCompare(when(a))),
  ];
}

export default function Transport() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [type, setType] = useState('');
  const [open, setOpen] = useState(null); // a booking, or {} for a new one

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([transportAPI.list(), enquiriesAPI.list(), quotesAPI.list()])
      .then(([bookings, leads, quotes]) => setData({ bookings: bookings.data, leads: leads.data, quotes: quotes.data }))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const leads = new Map(data.leads.map(l => [l.id, l]));
    const quotes = new Map();
    data.quotes.forEach(q => { if (q.enquiry_id && !quotes.has(q.enquiry_id)) quotes.set(q.enquiry_id, q); }); // newest first
    return inOrder(data.bookings).map(b => ({
      booking: b,
      kind: kindOf(b),
      name: b.client_name || leads.get(b.enquiry_id)?.client_name || '',
      quote: quotes.get(b.enquiry_id)?.quote_no || '',
    }));
  }, [data]);

  const query = text.trim().toLowerCase();
  const shown = rows.filter(({ booking: b, kind, name, quote }) => (!type || kind.id === type) && (
    !query || [name, quote, b.from_location, b.to_location, b.booking_ref, b.carrier_name, b.carrier_code]
      .some(v => v?.toLowerCase().includes(query))));
  const done = () => { setOpen(null); load(); };

  return (
    <div data-testid="v16-transport">
      <PageHead title="Transport" hint="Confirmed departures and pending tickets · Local service times">
        <button type="button" className="v16-btn primary" disabled={!data} onClick={() => setOpen({})}><Plus size={18} />Add manually</button>
      </PageHead>
      {!data ? <PageState failed={failed} onRetry={load} /> : (
        <section className="v16-panel v16-card">
          <input className="v16-input v16-find" type="search" placeholder="Find a client, route or PNR"
            aria-label="Find a client, route or PNR" value={text} onChange={e => setText(e.target.value)} />
          <Tabs label="Type" options={TYPES} value={type} onChange={setType} />
          {shown.length ? (
            <table className="v16-table">
              <thead><tr>{['Passenger', 'Service', 'Departure', 'PNR / Ref', 'Quote', 'Status'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {shown.map(({ booking: b, kind, name, quote }) => (
                  <tr key={b.id} onClick={() => setOpen(b)}>
                    <td className="who">
                      <button type="button" className="v16-rowlink" onClick={e => { e.stopPropagation(); setOpen(b); }}>{name || 'No passenger name'}</button>
                    </td>
                    <td className="service" data-label="Service">
                      <span className="v16-service">
                        <span className={`v16-tile ${kind.tone}`} title={kind.one}><kind.icon size={18} /><span className="sr-only">{kind.one}</span></span>
                        <span>{b.carrier_code && `${b.carrier_code} · `}{b.from_location} <ArrowRight size={15} aria-label="to" /> {b.to_location}</span>
                      </span>
                    </td>
                    <td data-label="Departure">{shortDate(b.dep_date)}{b.dep_time && ` · ${b.dep_time}`}</td>
                    <td className="ref" data-label="PNR / Ref">{b.booking_ref || '—'}</td>
                    <td data-label="Quote">{quote || '—'}</td>
                    <td data-label="Status"><Tag tone={STATUS_TONES[b.status]}>{b.status || 'No status'}</Tag></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="v16-empty">{query || type ? 'Nothing matches this search.' : 'No transport bookings yet.'}</div>}
          {data.bookings.length >= LIMIT && <p className="v16-hint">Only the {LIMIT} latest departures are listed here.</p>}
        </section>
      )}
      {open && <BookingForm booking={open.id ? open : null} leads={data.leads} onClose={() => setOpen(null)} onSaved={done} />}
    </div>
  );
}
