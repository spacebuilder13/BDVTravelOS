import React, { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { settingsAPI } from '../../services/api';
import { Field, PageState, Panel } from '../leads/parts';
import { useRecord } from '../leads/useRecord';

const FIELDS = [
  ['company_name', 'Company'], ['tagline', 'Tagline'], ['website', 'Website'], ['email', 'Email'], ['phone', 'Phone'], ['iata_code', 'IATA code'],
  ['address_line1', 'Address'], ['address_line2', 'Area or landmark'], ['city', 'City'], ['state', 'State'], ['pincode', 'Postal code'], ['country', 'Country'],
  ['gstin', 'GSTIN'], ['pan', 'PAN'],
];
const KEYS = [...FIELDS.map(([key]) => key), 'logo_base64'];
const MAX_LOGO = 500 * 1024;
const fetchBrand = () => settingsAPI.getBrand().then(r => r.data);
const pick = (brand) => Object.fromEntries(KEYS.map(k => [k, brand[k] || '']));

export default function Company() {
  const { data, status, update, reload } = useRecord(fetchBrand);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef(null);
  useEffect(() => { if (data) setForm(pick(data)); }, [data]);
  if (!data || !form) return <PageState failed={status === 'failed'} onRetry={reload} />;

  const start = pick(data);
  const changed = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v !== start[k]));
  // Until the first save the server only suggests values, so that save has to include them all.
  const toSave = data.updated_at ? changed : { ...form, ...changed };
  const chooseLogo = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_LOGO) { setError('Choose a PNG, JPG or WebP logo under 500 KB.'); return; }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setForm(f => ({ ...f, logo_base64: reader.result }));
    reader.readAsDataURL(file);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim()) { setError('Enter the company name.'); return; }
    setError('');
    setSaving(true);
    try {
      update((await settingsAPI.updateBrand(toSave)).data);
      toast.success('Company profile saved');
    } catch {
      setError('Could not save. Your entries are still here, please try again.');
    }
    setSaving(false);
  };

  return (
    <Panel title="Company profile">
      <form onSubmit={submit} noValidate>
        <div className="v16-row v16-logo">
          {form.logo_base64 ? <img src={form.logo_base64} alt="Company logo" /> : <span className="v16-hint">No logo yet</span>}
          <button type="button" className="v16-btn" onClick={() => picker.current.click()}><Upload size={18} />{form.logo_base64 ? 'Change logo' : 'Add logo'}</button>
          {form.logo_base64 && <button type="button" className="v16-btn plain" onClick={() => setForm(f => ({ ...f, logo_base64: '' }))}>Remove logo</button>}
          <input ref={picker} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} />
        </div>
        <div className="v16-fields two">
          {FIELDS.map(([key, label]) => (
            <Field key={key} label={label}>
              <input className="v16-input" value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: ['gstin', 'pan'].includes(key) ? e.target.value.toUpperCase() : e.target.value }))} />
            </Field>
          ))}
        </div>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <button type="submit" className="v16-btn primary v16-submit-row" disabled={saving || !Object.keys(changed).length}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Panel>
  );
}
