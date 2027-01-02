import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { enquiriesAPI, staffAPI } from '../../services/api';
import Modal from '../Modal';
import { advisorOf } from './format';
import { Field } from './parts';

const SOURCES = ['WhatsApp', 'Walk-in', 'Referral', 'Online', 'Trade Show', 'Manual', 'Other'];
const PURPOSES = ['Leisure', 'Honeymoon', 'Family', 'Adventure', 'Business', 'Group', 'Pilgrimage'];
const SERVICES = ['Tour', 'Flight', 'Hotel', 'Visa', 'Transport', 'Insurance', 'Other'];

const blank = (user) => ({
  client_name: '', phone: '', email: '', destination: '', travel_date: '', return_date: '',
  pax_adults: 2, pax_children: 0, budget: '', source: 'WhatsApp', travel_type: 'Leisure', service_type: 'Tour',
  notes: '', assigned_to_staff_id: user?.id || '', assigned_to_name: user?.name || '',
});

/** Adds an enquiry, or edits `lead`. */
export default function EnquiryForm({ lead, onClose, onSaved }) {
  const { user } = useAuth();
  const [start] = useState(() => {
    const empty = blank(user);
    if (!lead) return empty;
    return Object.fromEntries(Object.keys(empty).map(k => [k, lead[k] ?? (k.startsWith('pax_') ? 0 : '')]));
  });
  const [form, setForm] = useState(start);
  const [staff, setStaff] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { staffAPI.list().then(r => setStaff(r.data || [])).catch(() => {}); }, []);

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));
  const setAdvisor = (e) => {
    const person = staff.find(s => s.id === e.target.value);
    setForm(f => ({ ...f, assigned_to_staff_id: person?.id || '', assigned_to_name: person?.name || '' }));
  };
  // Keep a value saved by the older form, or a person who has left, in the list.
  const withCurrent = (list, value) => (value && !list.includes(value) ? [value, ...list] : list);
  const advisors = form.assigned_to_staff_id && !staff.some(s => s.id === form.assigned_to_staff_id)
    ? [{ id: form.assigned_to_staff_id, name: form.assigned_to_name || advisorOf(lead) }, ...staff] : staff;

  const submit = async (e) => {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => {
      if (k.startsWith('pax_')) return [k, Number(v) || 0];
      return [k, typeof v === 'string' ? v.trim() || null : v];
    }));
    if (!clean.client_name || !clean.destination) { setError('Enter the client name and destination.'); return; }
    if (clean.travel_date && clean.return_date && clean.return_date < clean.travel_date) {
      setError('The return date is before the travel date.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      if (lead) {
        // Saving replaces the whole record, so start from the newest copy and
        // send back only what was changed here.
        const { data: latest } = await enquiriesAPI.get(lead.id);
        const changed = Object.fromEntries(Object.entries(clean).filter(([k]) => form[k] !== start[k]));
        const res = await enquiriesAPI.update(lead.id, {
          ...latest, pax_adults: latest.pax_adults ?? 1, pax_children: latest.pax_children ?? 0, ...changed,
        });
        toast.success('Enquiry saved');
        onSaved(res.data);
      } else {
        const res = await enquiriesAPI.create({ ...clean, pipeline_stage: 'New', company: 'BDVV' });
        toast.success('Enquiry saved');
        onSaved(res.data);
      }
    } catch {
      setError('Could not save the enquiry. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  const text = (label, key, props) => (
    <Field label={label}><input className="v16-input" value={form[key]} onChange={set(key)} {...props} /></Field>
  );
  const pick = (label, key, options) => (
    <Field label={label}>
      <select className="v16-input" value={form[key]} onChange={set(key)}>
        <option value="">Not set</option>
        {withCurrent(options, form[key]).map(o => <option key={o}>{o}</option>)}
      </select>
    </Field>
  );

  return (
    <Modal title={lead ? 'Edit enquiry' : 'New enquiry'} onClose={onClose} data-testid="v16-enquiry-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields">
          {text('Client name', 'client_name', { autoFocus: true, required: true })}
          {text('Phone', 'phone', { type: 'tel' })}
          {text('Email', 'email', { type: 'email' })}
          {text('Destination', 'destination', { required: true })}
          {text('Travel date', 'travel_date', { type: 'date' })}
          {text('Return date', 'return_date', { type: 'date', min: form.travel_date || undefined })}
          {text('Adults', 'pax_adults', { type: 'number', min: 1 })}
          {text('Children', 'pax_children', { type: 'number', min: 0 })}
          {text('Budget ₹', 'budget', { inputMode: 'numeric' })}
          <Field label="Advisor">
            <select className="v16-input" value={form.assigned_to_staff_id} onChange={setAdvisor}>
              <option value="">Not assigned</option>
              {advisors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {pick('Source', 'source', SOURCES)}
          {pick('Purpose', 'travel_type', PURPOSES)}
          {pick('Service', 'service_type', SERVICES)}
          <Field label="Notes" wide><textarea className="v16-input" rows={3} value={form.notes} onChange={set('notes')} /></Field>
        </div>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <button type="submit" className="v16-btn primary v16-submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save enquiry'}
        </button>
      </form>
    </Modal>
  );
}
