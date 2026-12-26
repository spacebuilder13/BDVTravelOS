import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import Modal from '../Modal';
import { Facts, Field, Tag } from '../leads/parts';
import { fileLink } from '../../services/fileLinks';
import { BLOCK_STATUS, kindOf } from './blocks';
import { getBlockDesc, getBlockDetails, getBlockLinks, getBlockTitle } from './describe';

function Block({ block, first, last, onEdit, onMove }) {
  const { icon: Icon, name, tone } = kindOf(block.block_type);
  const [status, statusTone] = BLOCK_STATUS[block.status] || BLOCK_STATUS.suggested;
  const title = getBlockTitle(block);
  const details = getBlockDetails(block).filter(([, value]) => value);
  const text = [getBlockDesc(block), block.data?.notes].filter(Boolean);
  const links = getBlockLinks(block);
  return (
    <li>
      <div className="v16-item">
        <span className={`v16-tile ${tone}`}><Icon size={18} /></span>
        <span className="v16-item-text"><b>{title}</b><small>{[block.time && `${block.time} local time`, name].filter(Boolean).join(' · ')}</small></span>
        <Tag tone={statusTone}>{status}</Tag>
        <span className="v16-block-tools">
          <button type="button" className="v16-btn plain" disabled={first} aria-label={`Move ${title} up`} title="Move up" onClick={() => onMove(-1)}><ArrowUp size={17} /></button>
          <button type="button" className="v16-btn plain" disabled={last} aria-label={`Move ${title} down`} title="Move down" onClick={() => onMove(1)}><ArrowDown size={17} /></button>
          <button type="button" className="v16-btn plain" aria-label={`Edit ${title}`} title="Edit" onClick={onEdit}><Pencil size={17} /></button>
        </span>
      </div>
      {(details.length > 0 || text.length > 0 || block.data?.image_url) && (
        <details className="v16-block-more">
          <summary>Details</summary>
          {details.length > 0 && <Facts items={details} />}
          {text.map((t, i) => <p key={i}>{t}</p>)}
          {block.data?.image_url && <img src={fileLink(block.data.image_url)} alt={title} loading="lazy" />}
          {links.length > 0 && <p className="v16-row">{links.map(l => <a className="v16-btn" key={l.label} href={l.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{l.label}</a>)}</p>}
        </details>
      )}
    </li>
  );
}

export default function Day({ day, only, onAdd, onEdit, onMove, onChange, onRemove }) {
  const [dialog, setDialog] = useState(null); // 'edit' or 'remove'
  const [form, setForm] = useState({});
  const close = () => setDialog(null);
  const edit = () => { setForm({ date: day.date || '', day_label: day.day_label || '' }); setDialog('edit'); };
  return (
    <section className="v16-panel v16-card v16-trip-day" data-testid={`v16-day-${day.day_number}`}>
      <div className="v16-between">
        <div><h2>{[`Day ${day.day_number}`, day.day_label].filter(Boolean).join(' · ')}</h2>{day.date && <p className="v16-hint">{day.date}</p>}</div>
        <div className="v16-row">
          <button type="button" className="v16-btn plain" aria-label={`Edit day ${day.day_number}`} title="Name and date" onClick={edit}><Pencil size={17} /></button>
          <button type="button" className="v16-btn active" onClick={onAdd}><Plus size={18} />Add</button>
        </div>
      </div>
      {day.blocks.length
        ? <ul className="v16-blocks">{day.blocks.map((b, i) => <Block key={b.id} block={b} first={!i} last={i === day.blocks.length - 1} onEdit={() => onEdit(b)} onMove={by => onMove(b.id, by)} />)}</ul>
        : <p className="v16-hint">Nothing planned yet.</p>}
      {dialog === 'edit' && (
        <Modal title={`Day ${day.day_number}`} onClose={close}>
          <form onSubmit={e => { e.preventDefault(); onChange(form); close(); }}>
            <div className="v16-fields two">
              <Field label="Name"><input className="v16-input" placeholder="Arrival in Zurich" value={form.day_label} onChange={e => setForm(f => ({ ...f, day_label: e.target.value }))} /></Field>
              <Field label="Date"><input className="v16-input" placeholder="17 June 2027" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></Field>
            </div>
            <div className="v16-row v16-submit-row">
              <button type="button" className="v16-btn" onClick={close}>Cancel</button>
              <button type="submit" className="v16-btn primary">Done</button>
              {!only && <button type="button" className="v16-btn plain" onClick={() => setDialog('remove')}><Trash2 size={18} />Remove day</button>}
            </div>
          </form>
        </Modal>
      )}
      {dialog === 'remove' && (
        <Modal title={`Remove day ${day.day_number}?`} onClose={close}>
          <p>{day.blocks.length ? `Its ${day.blocks.length} item${day.blocks.length === 1 ? '' : 's'} will be removed too.` : 'This day is empty.'} Later days move up by one.</p>
          <div className="v16-row">
            <button type="button" className="v16-btn" onClick={close}>Keep it</button>
            <button type="button" className="v16-btn v16-danger" onClick={() => { close(); onRemove(); }}><Trash2 size={18} />Remove day</button>
          </div>
        </Modal>
      )}
    </section>
  );
}
