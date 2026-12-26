import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { sourcesAPI } from '../../services/sourcesAPI';
import { getTripFull } from '../../services/tripAPI';
import Modal from '../Modal';
import { shortDate } from '../leads/format';
import { Field } from '../leads/parts';
import { webAddress } from './groups';

const CURRENCIES = ['INR', 'USD', 'AED', 'EUR', 'GBP', 'SGD', 'THB', 'MYR', 'LKR', 'NPR'];

/** The journeys and stays of a trip, which a price can belong to. */
function partsOf(trip) {
  const stops = new Map((trip.stops || []).map(s => [s.id, s.place_name]));
  const place = (id) => (id === 'origin' ? trip.origin_name : stops.get(id)) || '?';
  return [
    ...(trip.legs || []).map(l => ({ id: l.id, type: 'leg', name: `${l.mode || 'Journey'} · ${place(l.from_stop_id)} to ${place(l.to_stop_id)}` })),
    ...(trip.stops || []).flatMap(s => (s.stays || []).map(h => ({ id: h.id, type: 'stay', name: `stay · ${h.hotel_name || s.place_name}` }))),
  ].map(p => ({ ...p, name: p.name[0].toUpperCase() + p.name.slice(1) }));
}

/** Saves a supplier's price, with where it came from, against a trip. Clients never see it. */
export default function PriceForm({ trips, tripId, onClose, onSaved }) {
  const [form, setForm] = useState({ trip: tripId || '', part: '', url: '', price: '', currency: 'INR', notes: '' });
  const [parts, setParts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const put = (values) => setForm(f => ({ ...f, ...values }));

  useEffect(() => {
    let current = true;
    setParts([]);
    if (form.trip) getTripFull(form.trip).then(t => current && setParts(partsOf(t))).catch(() => {});
    return () => { current = false; };
  }, [form.trip]);

  const submit = async (e) => {
    e.preventDefault();
    const url = webAddress(form.url);
    const price = form.price === '' ? null : Number(form.price);
    if (!form.trip) { setError('Choose the trip this price is for.'); return; }
    if (!url) { setError('Enter the full web address the price came from.'); return; }
    if (price !== null && !(price >= 0)) { setError('Enter a price of zero or more.'); return; }
    setError('');
    setSaving(true);
    const part = parts.find(p => p.id === form.part);
    try {
      await sourcesAPI.create({
        trip_id: form.trip, component_id: part?.id || null, component_type: part?.type || null, url,
        captured_price: price, captured_currency: form.currency, screenshot_url: null, notes: form.notes.trim() || null,
      });
      toast.success('Price saved to the trip');
      onSaved(form.trip);
    } catch {
      setError('Could not save the price. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title="Save supplier price" onClose={onClose} data-testid="v16-price-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Trip">
            <select className="v16-input" value={form.trip} onChange={e => put({ trip: e.target.value, part: '' })}>
              <option value="">Choose a trip</option>
              {trips.map(t => <option key={t.id} value={t.id}>{[t.client_name, t.quote_no || t.trip_title, t.start_date && shortDate(t.start_date)].filter(Boolean).join(' · ')}</option>)}
            </select>
          </Field>
          <Field label="Part of the trip">
            <select className="v16-input" value={form.part} disabled={!parts.length} onChange={e => put({ part: e.target.value })}>
              <option value="">Whole trip</option>
              {parts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Web address" wide><input className="v16-input" inputMode="url" value={form.url} onChange={e => put({ url: e.target.value })} /></Field>
          <Field label="Price"><input className="v16-input" type="number" min="0" step="any" value={form.price} onChange={e => put({ price: e.target.value })} /></Field>
          <Field label="Currency">
            <select className="v16-input" value={form.currency} onChange={e => put({ currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select>
          </Field>
          <Field label="Notes" wide><textarea className="v16-input" rows={2} value={form.notes} onChange={e => put({ notes: e.target.value })} /></Field>
        </div>
        <p className="v16-hint">Kept for the team as a record of the source. It doesn’t change the quote or its price.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save price'}</button>
        </div>
      </form>
    </Modal>
  );
}
