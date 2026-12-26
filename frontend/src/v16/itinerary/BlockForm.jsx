import React, { useState } from 'react';
import { itineraryAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { BLOCK_STATUS, KINDS, kindOf, newId } from './blocks';
import { FIELDS } from './fields';
import Photo from './Photo';

/** Fills the empty and matching fields from a hotel, booking or restaurant page. */
function FillFromLink({ kind, onFilled }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { text, bad }
  const fill = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { success, data, error } = (await itineraryAPI.extractFromUrl({ url: url.trim(), block_type: kind })).data;
      const count = Object.keys(data || {}).length;
      if (success && count) {
        onFilled(data);
        setNote({ text: `${count} field${count === 1 ? '' : 's'} filled. Check them before you save.` });
      } else setNote({ text: error || 'Nothing could be read from this link.', bad: true });
    } catch {
      setNote({ text: 'Could not read this link. Please try again.', bad: true });
    }
    setBusy(false);
  };
  return (
    <div className="v16-fill">
      <Field label="Fill from a link (uses AI)">
        <input className="v16-input" inputMode="url" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (url.trim() && !busy) fill(); } }} />
      </Field>
      <button type="button" className="v16-btn" disabled={busy || !url.trim()} onClick={fill}>{busy ? 'Reading…' : 'Fill'}</button>
      {note && <p className={note.bad ? 'v16-error' : 'v16-hint'} role="status">{note.text}</p>}
    </div>
  );
}

export default function BlockForm({ block, days, day, onClose, onDone, onDelete }) {
  const [id] = useState(() => block?.id || newId());
  const [form, setForm] = useState({ block_type: block?.block_type || '', status: block?.status || 'suggested', time: block?.time || '', data: block?.data || {} });
  const [to, setTo] = useState(day);
  const [filled, setFilled] = useState([]);
  const [asking, setAsking] = useState(false);
  const put = (values) => setForm(f => ({ ...f, ...values }));
  const putData = (values) => setForm(f => ({ ...f, data: { ...f.data, ...values } }));
  const setValue = (name, value) => { putData({ [name]: value }); setFilled(list => list.filter(n => n !== name)); };
  // Changing the type of a new block starts it again. An existing block keeps what it holds.
  const choose = (key) => { if (key !== form.block_type) put({ block_type: key, ...(!block && { data: {} }) }); setFilled([]); };

  if (!form.block_type) {
    return (
      <Modal title="What do you want to add?" onClose={onClose} data-testid="v16-block-form">
        <div className="v16-kinds">
          {KINDS.map(({ key, name, icon: Icon, tone }) => (
            <button type="button" className="v16-btn" key={key} onClick={() => choose(key)}><span className={`v16-tile ${tone}`}><Icon size={18} /></span>{name}</button>
          ))}
        </div>
      </Modal>
    );
  }
  const submit = (e) => { e.preventDefault(); onDone({ ...block, id, ...form, order: block?.order ?? 0 }, to); };
  return (
    <Modal title={`${block ? 'Edit' : 'Add'} ${kindOf(form.block_type).name.toLowerCase()}`} onClose={onClose} data-testid="v16-block-form">
      <form onSubmit={submit} noValidate>
        <FillFromLink kind={form.block_type} onFilled={data => { putData(data); setFilled(Object.keys(data)); }} />
        <div className="v16-fields two">
          <Field label="Type"><select className="v16-input" value={form.block_type} onChange={e => choose(e.target.value)}>{KINDS.map(k => <option key={k.key} value={k.key}>{k.name}</option>)}</select></Field>
          <Field label="Status"><select className="v16-input" value={form.status} onChange={e => put({ status: e.target.value })}>{Object.entries(BLOCK_STATUS).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}</select></Field>
          <Field label="Time (local)"><input className="v16-input" placeholder="09:30" value={form.time} onChange={e => put({ time: e.target.value })} /></Field>
          <Field label="Day"><select className="v16-input" value={to} onChange={e => setTo(Number(e.target.value))}>{days.map((d, i) => <option key={i} value={i}>{[`Day ${i + 1}`, d.day_label || d.date].filter(Boolean).join(' · ')}</option>)}</select></Field>
          {(FIELDS[form.block_type] || []).map(({ n, l, t, ph, span, options = [] }) => {
            const props = { className: `v16-input${filled.includes(n) ? ' filled' : ''}`, value: form.data[n] || '', onChange: e => setValue(n, e.target.value) };
            return (
              <Field key={n} label={filled.includes(n) ? `${l} · from the link` : l} wide={span === 2}>
                {t === 'textarea' && <textarea rows={3} placeholder={ph} {...props} />}
                {t === 'select' && (
                  <select {...props}>
                    <option value="">Not set</option>
                    {props.value && !options.includes(props.value) && <option>{props.value}</option>}
                    {options.map(o => <option key={o}>{o}</option>)}
                  </select>
                )}
                {t === 'input' && <input placeholder={ph} {...props} />}
              </Field>
            );
          })}
        </div>
        <Photo blockId={id} url={form.data.image_url} onChange={image_url => putData({ image_url })} />
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary">{block ? 'Done' : 'Add to day'}</button>
          {block && (asking
            ? <button type="button" className="v16-btn v16-danger" onClick={onDelete}>Yes, remove it</button>
            : <button type="button" className="v16-btn plain" onClick={() => setAsking(true)}>Remove</button>)}
        </div>
      </form>
    </Modal>
  );
}
