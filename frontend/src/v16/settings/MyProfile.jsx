import React, { useState } from 'react';
import { toast } from 'sonner';
import { ROLE_LABELS } from '../../constants/roles';
import { useAuth } from '../../contexts/AuthContext';
import { Facts, Panel } from '../leads/parts';
import PinBox, { isPin, serverSays } from './PinBox';

const EMPTY = { now: '', next: '', again: '' };

export default function MyProfile() {
  const { user, changePin } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const put = (key) => (value) => setForm(f => ({ ...f, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!Object.values(form).every(isPin)) { setError('Each PIN needs four digits.'); return; }
    if (form.next !== form.again) { setError('The new PINs don’t match.'); return; }
    setError('');
    setSaving(true);
    try {
      await changePin(form.now, form.next);
      setForm(EMPTY);
      toast.success('PIN changed. Your other sessions are signed out.');
    } catch (err) {
      setError(serverSays(err, 'Could not change the PIN. Please try again.'));
    }
    setSaving(false);
  };
  return (
    <div className="v16-two">
      <Panel title="My profile"><Facts items={[['Name', user.name], ['Role', ROLE_LABELS[user.role] || user.role]]} /></Panel>
      <Panel title="Change my PIN">
        <form onSubmit={submit} noValidate>
          <div className="v16-fields two">
            <PinBox label="Current PIN" current value={form.now} onChange={put('now')} />
            <PinBox label="New PIN" value={form.next} onChange={put('next')} />
            <PinBox label="New PIN again" value={form.again} onChange={put('again')} />
          </div>
          {error && <p className="v16-error" role="alert">{error}</p>}
          <button type="submit" className="v16-btn primary v16-submit-row" disabled={saving}>{saving ? 'Saving…' : 'Change PIN'}</button>
        </form>
      </Panel>
    </div>
  );
}
