import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ROLES, ROLE_LABELS } from '../../constants/roles';
import { useAuth } from '../../contexts/AuthContext';
import { staffManagementAPI } from '../../services/api';
import Modal from '../Modal';
import { initials } from '../leads/format';
import { Field, PageState, Panel, Tag } from '../leads/parts';
import { useRecord } from '../leads/useRecord';
import { canOpen } from '../navigation';
import PinBox, { isPin, serverSays } from './PinBox';

const fetchTeam = () => staffManagementAPI.list().then(r => ({ staff: [...r.data].sort((a, b) => a.name.localeCompare(b.name)) }));
const AREAS = [
  ['Dashboard and Compass AI', null], ['Leads & Clients, quotes', ROLES.crm], ['Trip Planner, itineraries', ROLES.planner],
  ['Visa & Documents', ROLES.visa], ['Transport', ROLES.transport], ['Maps, Supplier Browser', ROLES.research], ['Settings', ROLES.admin],
];
const SHOWN_ROLES = ['admin', 'sales', 'operations', 'accounts'];

function MemberForm({ member, isSelf, onClose, onSaved }) {
  const [form, setForm] = useState({ name: member?.name || '', role: member?.role || 'sales', pin: '' });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const locked = !!member?.is_protected;
  const put = (values) => setForm(f => ({ ...f, ...values }));
  const run = async (work, done, failed) => {
    setError('');
    setBusy(true);
    try {
      await work();
      toast.success(done);
      onSaved();
    } catch (e) {
      setError(serverSays(e, failed));
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) { setError('Enter a name.'); return; }
    if (!member) {
      if (!isPin(form.pin)) { setError('Enter a PIN of four digits.'); return; }
      run(() => staffManagementAPI.create({ ...form, name }), `${name} added`, 'Could not add this person. Please try again.');
      return;
    }
    if (form.pin && !isPin(form.pin)) { setError('A new PIN needs four digits. Leave it empty to keep the current one.'); return; }
    const changed = { ...(name !== member.name && { name }), ...(form.role !== member.role && { role: form.role }) };
    run(async () => {
      if (Object.keys(changed).length) await staffManagementAPI.update(member.id, changed);
      if (form.pin) await staffManagementAPI.resetPin(member.id, form.pin);
    }, form.pin ? 'Saved. Their other sessions are signed out.' : 'Saved', 'Could not save everything. Please check this person and try again.');
  };

  return (
    <Modal title={member ? 'Team member' : 'Add member'} onClose={onClose} data-testid="v16-member-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Name"><input className="v16-input" autoComplete="off" disabled={locked} value={form.name} onChange={e => put({ name: e.target.value })} /></Field>
          <Field label="Role">
            <select className="v16-input" disabled={locked || isSelf} value={form.role} onChange={e => put({ role: e.target.value })}>
              {Object.entries(ROLE_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </Field>
          {!isSelf && <PinBox label={member ? 'New PIN (leave empty to keep)' : 'Four-digit PIN'} value={form.pin} onChange={pin => put({ pin })} />}
        </div>
        {locked && <p className="v16-hint">This is a protected administrator, so the name and role can’t be changed here.</p>}
        {isSelf && <p className="v16-hint">You can’t change your own role. Change your PIN under My profile.</p>}
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          {!(locked && isSelf) && <button type="submit" className="v16-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>}
          {member && !locked && !isSelf && (asking ? (
            <button type="button" className="v16-btn v16-danger" disabled={busy} onClick={() => run(() => staffManagementAPI.delete(member.id), `${member.name} removed`, 'Could not remove this person. Please try again.')}><Trash2 size={18} />Remove for good</button>
          ) : (
            <button type="button" className="v16-btn plain" disabled={busy} onClick={() => setAsking(true)}><Trash2 size={18} />Remove</button>
          ))}
        </div>
      </form>
    </Modal>
  );
}

export default function Team() {
  const { user } = useAuth();
  const { data, status, reload, refresh } = useRecord(fetchTeam);
  const [open, setOpen] = useState(null); // a person, or {} for a new one
  if (!data) return <PageState failed={status === 'failed'} onRetry={reload} />;
  return (
    <div className="v16-two">
      <Panel title="Team members" action={<button type="button" className="v16-btn active" onClick={() => setOpen({})}><Plus size={18} />Add member</button>}>
        <div>
          {data.staff.map(s => (
            <div className="v16-item" key={s.id}>
              <span className="v16-avatar">{s.initials || initials(s.name)}</span>
              <span className="v16-item-text"><b>{s.name}</b><small>{ROLE_LABELS[s.role] || s.role}{s.is_active === false && ' · Can’t sign in'}</small></span>
              {s.id === user.id && <Tag>You</Tag>}
              <button type="button" className="v16-btn plain" aria-label={`Edit ${s.name}`} title="Edit" onClick={() => setOpen(s)}><Pencil size={18} /></button>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="What each role can open">
        <table className="v16-roles">
          <thead><tr><th scope="col">Area</th>{SHOWN_ROLES.map(r => <th scope="col" key={r}>{{ admin: 'Admin', operations: 'Ops' }[r] || ROLE_LABELS[r]}</th>)}</tr></thead>
          <tbody>
            {AREAS.map(([name, roles]) => (
              <tr key={name}><th scope="row">{name}</th>{SHOWN_ROLES.map(r => <td key={r}>{canOpen(roles, r) ? <Tag tone="green">Yes</Tag> : '—'}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="v16-hint">Tour guides have the same access as accounts. The server checks these roles too.</p>
      </Panel>
      {open && <MemberForm member={open.id ? open : null} isSelf={open.id === user.id} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); refresh(); }} />}
    </div>
  );
}
