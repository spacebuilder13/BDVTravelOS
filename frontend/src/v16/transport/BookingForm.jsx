import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { transportAPI } from '../../services/api';
import Modal from '../Modal';
import { isDay } from '../dashboard/days';
import { Field } from '../leads/parts';
import { KINDS, STATUS_TONES } from './kinds';

const EMPTY = {
  enquiry_id: '', client_name: '', transport_type: 'flight', from_location: '', to_location: '', dep_date: '', dep_time: '',
  booking_ref: '', status: 'Pending', arr_time: '', carrier_name: '', carrier_code: '', travel_class: '', seat_numbers: '',
  pax_adults: 1, pax_children: 0, pax_infants: 0, amount: 0, currency: 'INR', notes: '',
};
const NUMBERS = ['pax_adults', 'pax_children', 'pax_infants', 'amount'];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED'];
/** Older bookings can hold a time as free text. A time box would blank it. */
const timeType = (value) => (!value || /^\d{2}:\d{2}$/.test(value) ? 'time' : 'text');
const withCurrent = (list, value) => (value && !list.includes(value) ? [...list, value] : list);

export default function BookingForm({ booking, leads, onClose, onSaved }) {
  const [start] = useState(() => Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, booking?.[k] ?? v])));
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const put = (values) => setForm(f => ({ ...f, ...values }));
  const box = (key, props) => <input className="v16-input" value={form[key]} onChange={e => put({ [key]: e.target.value })} {...props} />;

  // Choosing a lead fills the passenger's name unless someone already typed another.
  const pickLead = (id) => {
    const nameOf = (x) => leads.find(l => l.id === x)?.client_name || '';
    const typed = form.client_name && form.client_name !== nameOf(form.enquiry_id);
    put({ enquiry_id: id, ...(!typed && { client_name: nameOf(id) }) });
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (!body.client_name) return setError('Enter the passenger name.');
    if (!body.from_location || !body.to_location) return setError('Enter where the service leaves from and goes to.');
    if (!isDay(body.dep_date)) return setError('Enter the departure date.');
    NUMBERS.forEach(k => { body[k] = Number(body[k] || 0); });
    if (NUMBERS.some(k => !(body[k] >= 0)) || NUMBERS.slice(0, 3).some(k => !Number.isInteger(body[k]))) {
      return setError('Travellers and amount must be zero or more.');
    }
    setError('');
    setBusy('save');
    try {
      // Only what changed is sent, so a change someone else just made is kept.
      if (booking) await transportAPI.update(booking.id, Object.fromEntries(Object.entries(body).filter(([k, v]) => v !== start[k])));
      else await transportAPI.create(body);
      toast.success(booking ? 'Booking saved' : 'Booking added');
      onSaved();
    } catch {
      setError('Could not save the booking. Your entries are still here, please try again.');
      setBusy('');
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await transportAPI.delete(booking.id);
      toast.success('Booking deleted');
      onSaved();
    } catch {
      setError('Could not delete the booking. Please try again.');
      setBusy('');
    }
  };

  return (
    <Modal title={booking ? 'Edit transport' : 'Transport'} onClose={onClose} data-testid="v16-booking-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Lead">
            <select className="v16-input" value={form.enquiry_id} onChange={e => pickLead(e.target.value)}>
              <option value="">Not linked</option>
              {form.enquiry_id && !leads.some(l => l.id === form.enquiry_id) && <option value={form.enquiry_id}>Deleted lead</option>}
              {leads.map(l => <option key={l.id} value={l.id}>{[l.client_name, l.destination].filter(Boolean).join(' · ')}</option>)}
            </select>
          </Field>
          <Field label="Passenger">{box('client_name')}</Field>
          <Field label="Service">
            <select className="v16-input" value={form.transport_type} onChange={e => put({ transport_type: e.target.value })}>
              {KINDS.map(k => <option key={k.id} value={k.id}>{k.one}</option>)}
            </select>
          </Field>
          <Field label="Flight, train or service number">{box('carrier_code')}</Field>
          <Field label="From">{box('from_location')}</Field>
          <Field label="To">{box('to_location')}</Field>
          <Field label="Departure date">{box('dep_date', { type: 'date' })}</Field>
          <Field label="Departure time (local)">{box('dep_time', { type: timeType(start.dep_time) })}</Field>
          <Field label="PNR or reference">{box('booking_ref')}</Field>
          <Field label="Status">
            <select className="v16-input" value={form.status} onChange={e => put({ status: e.target.value })}>
              {withCurrent(Object.keys(STATUS_TONES), form.status).map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <details className="v16-more">
          <summary>More details</summary>
          <div className="v16-fields">
            <Field label="Operator">{box('carrier_name')}</Field>
            <Field label="Arrival time (local)">{box('arr_time', { type: timeType(start.arr_time) })}</Field>
            <Field label="Class">{box('travel_class')}</Field>
            <Field label="Seats">{box('seat_numbers')}</Field>
            <Field label="Amount">{box('amount', { type: 'number', min: 0, step: 'any' })}</Field>
            <Field label="Currency">
              <select className="v16-input" value={form.currency} onChange={e => put({ currency: e.target.value })}>
                {withCurrent(CURRENCIES, form.currency).map(c => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Adults">{box('pax_adults', { type: 'number', min: 0 })}</Field>
            <Field label="Children">{box('pax_children', { type: 'number', min: 0 })}</Field>
            <Field label="Infants">{box('pax_infants', { type: 'number', min: 0 })}</Field>
            <Field label="Notes" wide><textarea className="v16-input" rows={3} value={form.notes} onChange={e => put({ notes: e.target.value })} /></Field>
          </div>
        </details>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
          {booking && (asking ? (
            <button type="button" className="v16-btn v16-danger" disabled={!!busy} onClick={remove}><Trash2 size={18} />Delete for good</button>
          ) : (
            <button type="button" className="v16-btn plain" disabled={!!busy} onClick={() => setAsking(true)}><Trash2 size={18} />Delete</button>
          ))}
        </div>
      </form>
    </Modal>
  );
}
