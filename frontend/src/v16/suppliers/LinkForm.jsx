import React, { useState } from 'react';
import { toast } from 'sonner';
import { quickLinksAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { GROUPS, SUGGESTIONS, webAddress } from './groups';

export default function LinkForm({ links, onClose, onSaved }) {
  const [form, setForm] = useState({ label: '', url: '', category: 'Flights' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const put = (values) => setForm(f => ({ ...f, ...values }));
  const known = new Set(links.map(l => webAddress(l.url)));
  const ideas = SUGGESTIONS.filter(s => !known.has(webAddress(s.url)));

  const submit = async (e) => {
    e.preventDefault();
    const url = webAddress(form.url);
    if (!form.label.trim() || !url) { setError('Enter a name and a full web address.'); return; }
    if (known.has(url)) { setError('This address is already saved.'); return; }
    setError('');
    setSaving(true);
    try {
      const { data } = await quickLinksAPI.create({ label: form.label.trim(), url, category: form.category });
      toast.success('Quick link added');
      onSaved(data);
    } catch {
      setError('Could not add the link. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title="Add quick link" onClose={onClose} data-testid="v16-link-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Name"><input className="v16-input" value={form.label} onChange={e => put({ label: e.target.value })} /></Field>
          <Field label="Type">
            <select className="v16-input" value={form.category} onChange={e => put({ category: e.target.value })}>
              {GROUPS.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Web address" wide><input className="v16-input" inputMode="url" placeholder="supplier.com" value={form.url} onChange={e => put({ url: e.target.value })} /></Field>
        </div>
        {ideas.length > 0 && (
          <div className="v16-ideas">
            <p className="v16-hint">Or start from a common one:</p>
            <div className="v16-tabs">{ideas.map(s => <button type="button" className="v16-btn" key={s.url} onClick={() => setForm(s)}>{s.label}</button>)}</div>
          </div>
        )}
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Adding…' : 'Add link'}</button>
        </div>
      </form>
    </Modal>
  );
}
