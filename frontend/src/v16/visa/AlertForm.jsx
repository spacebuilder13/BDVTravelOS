import React, { useState } from 'react';
import { toast } from 'sonner';
import { alertsAPI } from '../../services/api';
import Modal from '../Modal';
import { indiaToday, isDay } from '../dashboard/days';
import { Field } from '../leads/parts';

/** A visa alert is an ordinary alert linked to its application, so it also shows on the dashboard and under the bell. */
export default function AlertForm({ visas, visa, onClose, onSaved }) {
  const [form, setForm] = useState({ visaId: visa?.id || '', message: '', day: indiaToday(), time: '10:00' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const box = (key, props) => <input className="v16-input" value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} {...props} />;

  const submit = async (e) => {
    e.preventDefault();
    const linked = visa || visas.find(v => v.id === form.visaId);
    if (!linked) { setError('Choose an application.'); return; }
    if (!form.message.trim() || !isDay(form.day) || !form.time) { setError('Enter the alert, its date and its time.'); return; }
    setError('');
    setSaving(true);
    try {
      await alertsAPI.create({
        message: form.message.trim(), due_at: new Date(`${form.day}T${form.time}:00+05:30`).toISOString(),
        linked_entity_type: 'visa', linked_entity_id: linked.id, linked_entity_name: linked.client_name,
      });
      toast.success('Alert added');
      onSaved();
    } catch {
      setError('Could not add the alert. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title="Add alert" onClose={onClose} data-testid="v16-visa-alert">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          {!visa && (
            <Field label="Application" wide>
              <select className="v16-input" value={form.visaId} onChange={e => setForm(f => ({ ...f, visaId: e.target.value }))}>
                <option value="">Choose an application</option>
                {visas.map(v => <option key={v.id} value={v.id}>{v.client_name} · {v.country}</option>)}
              </select>
            </Field>
          )}
          <Field label="Alert" wide>{box('message', { maxLength: 200 })}</Field>
          <Field label="Due date">{box('day', { type: 'date' })}</Field>
          <Field label="Time (IST)">{box('time', { type: 'time' })}</Field>
        </div>
        <p className="v16-hint">Everyone on the team can see this alert under the bell.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Adding…' : 'Add alert'}</button>
        </div>
      </form>
    </Modal>
  );
}
