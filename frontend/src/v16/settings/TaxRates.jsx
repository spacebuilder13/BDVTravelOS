import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createTaxProfile, deleteTaxProfile, listTaxProfiles, updateTaxProfile } from '../../services/plannerAPI';
import Modal from '../Modal';
import { Field, PageState, Panel, Tag } from '../leads/parts';
import { useRecord } from '../leads/useRecord';

const fetchRates = () => listTaxProfiles().then(rates => ({ rates: rates || [] }));

function RateForm({ rate, onClose, onSaved }) {
  const [form, setForm] = useState({ label: rate?.label || '', rate: rate ? String(rate.rate) : '', on: rate?.is_enabled !== false });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const run = async (work, done) => {
    setError('');
    setBusy(true);
    try {
      await work();
      toast.success(done);
      onSaved();
    } catch {
      setError('Could not save the change. Please try again.');
      setBusy(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    const value = Number(form.rate);
    if (!form.label.trim() || form.rate === '' || !(value >= 0 && value <= 100)) { setError('Enter a name and a rate from 0 to 100.'); return; }
    const body = { label: form.label.trim(), rate: value, is_enabled: form.on };
    run(() => (rate ? updateTaxProfile(rate.id, body) : createTaxProfile(body)), 'Tax rate saved');
  };
  return (
    <Modal title={rate ? 'Edit tax rate' : 'Add tax rate'} onClose={onClose} data-testid="v16-tax-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Name"><input className="v16-input" value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} /></Field>
          <Field label="Rate (%)"><input className="v16-input" type="number" min="0" max="100" step="any" value={form.rate} onChange={e => setForm(f => ({ ...f, rate: e.target.value }))} /></Field>
        </div>
        <label className="v16-row v16-submit-row"><input type="checkbox" checked={form.on} onChange={e => setForm(f => ({ ...f, on: e.target.checked }))} />Add this tax to Trip Planner quotes</label>
        <p className="v16-hint">This changes the total of quotes made in the Trip Planner. Check rates with your accountant first.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          {rate && (asking
            ? <button type="button" className="v16-btn v16-danger" disabled={busy} onClick={() => run(() => deleteTaxProfile(rate.id), 'Tax rate deleted')}><Trash2 size={18} />Delete for good</button>
            : <button type="button" className="v16-btn plain" disabled={busy} onClick={() => setAsking(true)}><Trash2 size={18} />Delete</button>)}
        </div>
      </form>
    </Modal>
  );
}

export default function TaxRates() {
  const { data, status, reload, refresh } = useRecord(fetchRates);
  const [open, setOpen] = useState(null);
  if (!data) return <PageState failed={status === 'failed'} onRetry={reload} />;
  return (
    <Panel title="Tax rates" action={<button type="button" className="v16-btn active" onClick={() => setOpen({})}><Plus size={18} />Add rate</button>}>
      {data.rates.length ? (
        <div>
          {data.rates.map(r => (
            <div className="v16-item" key={r.id}>
              <span className="v16-item-text"><b>{r.label}</b><small>{r.rate}%{r.description && ` · ${r.description}`}</small></span>
              <Tag tone={r.is_enabled ? 'green' : 'gray'}>{r.is_enabled ? 'In use' : 'Off'}</Tag>
              <button type="button" className="v16-btn plain" aria-label={`Edit ${r.label}`} title="Edit" onClick={() => setOpen(r)}><Pencil size={18} /></button>
            </div>
          ))}
        </div>
      ) : <p className="v16-hint">No tax rates yet.</p>}
      {open && <RateForm rate={open.id ? open : null} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); refresh(); }} />}
    </Panel>
  );
}
