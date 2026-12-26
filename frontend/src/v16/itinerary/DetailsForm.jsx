import React, { useEffect, useState } from 'react';
import { clientsAPI, itineraryAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { emptyDay } from './blocks';
import { daysFrom, tripFrom } from './fromQuote';
import { quoteName, useConfirmed } from './useConfirmed';

const EMPTY = { title: '', client_id: '', client_name: '', enquiry_id: '', destination: '', start_date: '', end_date: '', pax_adults: 2, pax_children: 0, meal_preference: '' };

/** Starting from a confirmed quote fills the form and brings the quote's services with it. */
function StartFrom({ value, onChoose }) {
  const { quotes, failed } = useConfirmed();
  return (
    <Field label="Start from a confirmed quote" wide>
      <select className="v16-input" value={value?.id || ''} onChange={e => onChoose(quotes.find(q => q.id === e.target.value) || null)}>
        <option value="">{!quotes ? 'Loading…' : failed ? 'Could not load the quotes' : quotes.length ? 'No, start empty' : 'No confirmed quotes yet'}</option>
        {quotes?.map(q => <option key={q.id} value={q.id}>{quoteName(q)}</option>)}
      </select>
    </Field>
  );
}

/** Creates an itinerary, or changes the trip details of the open one (kept until that one is saved). */
export default function DetailsForm({ itinerary, onClose, onDone }) {
  const [form, setForm] = useState(() => {
    const from = itinerary || {};
    return Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, from[k] ?? v]));
  });
  const [quote, setQuote] = useState(null);
  const [clients, setClients] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const put = (values) => setForm(f => ({ ...f, ...values }));
  useEffect(() => { clientsAPI.list().then(r => setClients(r.data || [])).catch(() => {}); }, []);

  const choose = (q) => {
    setQuote(q);
    if (q) put({ ...tripFrom(q), title: [q.client_name, q.destination].filter(Boolean).join(' · ') || q.quote_no || '' });
  };

  const submit = async (e) => {
    e.preventDefault();
    const values = { ...form, title: form.title.trim(), pax_adults: Number(form.pax_adults), pax_children: Number(form.pax_children) };
    if (!values.title) { setError('Enter a title.'); return; }
    if (!Number.isInteger(values.pax_adults) || values.pax_adults < 1 || !Number.isInteger(values.pax_children) || values.pax_children < 0) { setError('Enter at least one adult, and whole numbers of travellers.'); return; }
    if (itinerary) { onDone(values); return; }
    setError('');
    setSaving(true);
    try {
      onDone((await itineraryAPI.create({ ...values, status: 'draft', days: quote ? daysFrom(quote).days : [emptyDay(1)] })).data);
    } catch {
      setError('Could not create the itinerary. Your entries are still here, please try again.');
      setSaving(false);
    }
  };
  const input = (key, label, more) => <Field label={label}><input className="v16-input" value={form[key]} onChange={e => put({ [key]: e.target.value })} {...more} /></Field>;

  return (
    <Modal title={itinerary ? 'Trip details' : 'New itinerary'} onClose={onClose} data-testid="v16-itinerary-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          {!itinerary && <StartFrom value={quote} onChoose={choose} />}
          <Field label="Title" wide><input className="v16-input" value={form.title} onChange={e => put({ title: e.target.value })} /></Field>
          <Field label="Client">
            <select className="v16-input" value={form.client_id} onChange={e => put({ client_id: e.target.value, client_name: clients.find(c => c.id === e.target.value)?.full_name || '' })}>
              <option value="">{form.client_name && !form.client_id ? form.client_name : 'No client'}</option>
              {form.client_id && !clients.some(c => c.id === form.client_id) && <option value={form.client_id}>{form.client_name || 'Linked client'}</option>}
              {clients.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
            </select>
          </Field>
          {input('destination', 'Destination')}
          {input('start_date', 'Start date', { placeholder: '17 June 2027' })}
          {input('end_date', 'End date', { placeholder: '28 June 2027' })}
          {input('pax_adults', 'Adults', { type: 'number', min: 1 })}
          {input('pax_children', 'Children', { type: 'number', min: 0 })}
          {input('meal_preference', 'Meal preference')}
        </div>
        {quote && <p className="v16-hint">Everything in the costing comes along, without prices.</p>}
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{itinerary ? 'Done' : saving ? 'Creating…' : 'Create itinerary'}</button>
        </div>
      </form>
    </Modal>
  );
}
