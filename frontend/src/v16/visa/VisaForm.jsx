import React, { useState } from 'react';
import { toast } from 'sonner';
import { visaAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { STATUS_TONES, VISA_TYPES } from './visas';

const EMPTY = {
  enquiry_id: '', client_name: '', country: '', visa_type: 'Tourist', status: 'In Progress',
  appointment_date: '', submission_date: '', notes: '',
};
const OPTIONAL = ['enquiry_id', 'appointment_date', 'submission_date'];
const withCurrent = (list, value) => (value && !list.includes(value) ? [...list, value] : list);

export default function VisaForm({ visa, leads, onClose, onSaved }) {
  const [start] = useState(() => Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, visa?.[k] ?? v])));
  const [form, setForm] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const put = (values) => setForm(f => ({ ...f, ...values }));
  const box = (key, props) => <input className="v16-input" value={form[key]} onChange={e => put({ [key]: e.target.value })} {...props} />;

  // Choosing a lead fills the name and country unless someone already typed them.
  const pickLead = (id) => {
    const old = leads.find(l => l.id === form.enquiry_id);
    const lead = leads.find(l => l.id === id);
    const fill = (key, from) => (!form[key] || form[key] === old?.[from] ? { [key]: lead?.[from] || '' } : {});
    put({ enquiry_id: id, ...fill('client_name', 'client_name'), ...fill('country', 'destination') });
  };

  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
    if (!body.client_name || !body.country) { setError('Enter the client and the country of issue.'); return; }
    OPTIONAL.forEach(k => { body[k] = body[k] || null; });
    setError('');
    setSaving(true);
    let saved;
    try {
      if (visa) {
        // Only what changed is sent, so a change someone else just made is kept.
        const changed = Object.fromEntries(Object.entries(body).filter(([k, v]) => (v ?? '') !== start[k]));
        saved = Object.keys(changed).length ? (await visaAPI.update(visa.id, changed)).data : visa;
      } else {
        saved = (await visaAPI.create(body)).data;
      }
    } catch {
      setError('Could not save the application. Your entries are still here, please try again.');
      setSaving(false);
      return;
    }
    if (!visa) {
      // The application is stored by now, so a failure here must not invite a second one.
      try {
        await visaAPI.addApplicant(saved.id, { name: body.client_name });
      } catch {
        toast.error('The application is saved, but its first applicant is not. Add them on the Documents tab.');
      }
    }
    toast.success(visa ? 'Application saved' : 'Application added');
    onSaved(saved);
  };

  return (
    <Modal title={visa ? 'Edit application' : 'New visa application'} onClose={onClose} data-testid="v16-visa-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Linked enquiry">
            <select className="v16-input" value={form.enquiry_id} onChange={e => pickLead(e.target.value)}>
              <option value="">Not linked</option>
              {form.enquiry_id && !leads.some(l => l.id === form.enquiry_id) && <option value={form.enquiry_id}>Deleted lead</option>}
              {leads.map(l => <option key={l.id} value={l.id}>{[l.client_name, l.destination].filter(Boolean).join(' · ')}</option>)}
            </select>
          </Field>
          <Field label="Client">{box('client_name')}</Field>
          <Field label="Country of issue">{box('country')}</Field>
          <Field label="Visa type">
            <select className="v16-input" value={form.visa_type} onChange={e => put({ visa_type: e.target.value })}>
              {withCurrent(VISA_TYPES, form.visa_type).map(t => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Appointment date">{box('appointment_date', { type: 'date' })}</Field>
          <Field label="Submitted on">{box('submission_date', { type: 'date' })}</Field>
          <Field label="Stage" wide>
            <select className="v16-input" value={form.status} onChange={e => put({ status: e.target.value })}>
              {withCurrent(Object.keys(STATUS_TONES), form.status).map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Notes" wide><textarea className="v16-input" rows={3} value={form.notes} onChange={e => put({ notes: e.target.value })} /></Field>
        </div>
        {!visa && <p className="v16-hint">The client is added as the first applicant with the standard document list.</p>}
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
