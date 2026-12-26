import React, { useState } from 'react';
import { toast } from 'sonner';
import { clientsAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from './parts';

const FIELDS = [
  ['full_name', 'Full name'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'],
  ['passport_no', 'Passport number'], ['passport_expiry', 'Passport expiry', 'date'], ['nationality', 'Nationality'],
  ['dob', 'Date of birth', 'date'], ['seat_preference', 'Seat'], ['meal_preference', 'Meal'],
  ['hotel_rating', 'Hotel'],
];

export default function ClientForm({ client, onClose, onSaved }) {
  const [start] = useState(() => Object.fromEntries([...FIELDS.map(f => f[0]), 'address', 'notes'].map(k => [k, client[k] || ''])));
  const [form, setForm] = useState(start);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) { setError('Enter the client’s name.'); return; }
    setError('');
    setSaving(true);
    try {
      // Saving replaces the whole record: start from the newest copy.
      const { data: latest } = await clientsAPI.get(client.id);
      const changed = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== start[k]).map(([k, v]) => [k, v.trim() || null]));
      if (changed.nationality === null) changed.nationality = '';
      const res = await clientsAPI.update(client.id, { ...latest, ...changed });
      toast.success('Profile saved');
      onSaved(res.data);
    } catch {
      setError('Could not save the profile. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit profile" onClose={onClose} data-testid="v16-client-form">
      <form onSubmit={submit} noValidate autoComplete="off">
        <div className="v16-fields">
          {FIELDS.map(([key, label, type = 'text']) => (
            <Field key={key} label={label}><input className="v16-input" type={type} value={form[key]} onChange={set(key)} /></Field>
          ))}
          <Field label="Address" wide><input className="v16-input" value={form.address} onChange={set('address')} /></Field>
          <Field label="Notes" wide><textarea className="v16-input" rows={3} value={form.notes} onChange={set('notes')} /></Field>
        </div>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <button type="submit" className="v16-btn primary v16-submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
      </form>
    </Modal>
  );
}
