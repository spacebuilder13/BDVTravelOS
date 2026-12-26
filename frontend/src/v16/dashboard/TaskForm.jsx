import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { alertsAPI, enquiriesAPI } from '../../services/api';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { show } from './days';

/** Tasks are saved as alerts, so they also appear under the bell for the whole team. */
export default function TaskForm({ day, canLink, onClose, onSaved }) {
  const [text, setText] = useState('');
  const [time, setTime] = useState('10:00');
  const [leadId, setLeadId] = useState('');
  const [leads, setLeads] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (canLink) enquiriesAPI.list().then(r => setLeads(r.data || [])).catch(() => {}); }, [canLink]);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || !time) { setError('Enter the task and its time.'); return; }
    setError('');
    setSaving(true);
    const lead = leads.find(l => l.id === leadId);
    try {
      await alertsAPI.create({
        message: text.trim(), due_at: new Date(`${day}T${time}:00+05:30`).toISOString(),
        ...(lead && { linked_entity_type: 'enquiry', linked_entity_id: lead.id, linked_entity_name: lead.client_name }),
      });
      toast.success('Task added');
      onSaved();
    } catch {
      setError('Could not add the task. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title={`Add task · ${show(day, 'd MMM')}`} onClose={onClose} data-testid="v16-task-form">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Task"><input className="v16-input" autoFocus maxLength={200} value={text} onChange={e => setText(e.target.value)} /></Field>
          <Field label="Time (IST)"><input className="v16-input" type="time" value={time} onChange={e => setTime(e.target.value)} /></Field>
          {canLink && (
            <Field label="Client" wide>
              <select className="v16-input" value={leadId} onChange={e => setLeadId(e.target.value)}>
                <option value="">No client</option>
                {leads.map(l => <option key={l.id} value={l.id}>{[l.client_name, l.destination].filter(Boolean).join(' · ')}</option>)}
              </select>
            </Field>
          )}
        </div>
        <p className="v16-hint">Everyone on the team can see this task here and under the bell.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}><Plus size={18} />{saving ? 'Adding…' : 'Add task'}</button>
        </div>
      </form>
    </Modal>
  );
}
