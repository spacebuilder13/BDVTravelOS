import React, { useEffect, useState } from 'react';
import { enquiriesAPI } from '../../services/api';
import Modal from '../Modal';
import WhatsAppForm from './WhatsAppForm';
import { initials } from './format';

/** Choose who to message, then write the draft. */
export default function WhatsAppPicker({ onClose }) {
  const [leads, setLeads] = useState(null);
  const [text, setText] = useState('');
  const [lead, setLead] = useState(null);
  useEffect(() => { enquiriesAPI.list().then(r => setLeads(r.data || [])).catch(() => setLeads('failed')); }, []);

  if (lead) {
    return <WhatsAppForm name={lead.client_name} phone={lead.phone} destination={lead.destination} stage={lead.pipeline_stage} onClose={onClose} />;
  }
  const query = text.trim().toLowerCase();
  const shown = Array.isArray(leads)
    ? leads.filter(l => !query || [l.client_name, l.destination, l.phone].some(v => v?.toLowerCase().includes(query))).slice(0, 8) : [];
  return (
    <Modal title="WhatsApp a client" onClose={onClose} data-testid="v16-whatsapp-picker">
      <input className="v16-input" autoFocus type="search" placeholder="Search by name, destination or phone"
        aria-label="Search by name, destination or phone" value={text} onChange={e => setText(e.target.value)} />
      <div>
        {shown.map(l => (
          <button type="button" key={l.id} className="v16-item" onClick={() => setLead(l)}>
            <span className="v16-avatar">{initials(l.client_name)}</span>
            <span className="v16-item-text"><b>{l.client_name}</b><small>{l.destination || 'No destination yet'}</small></span>
          </button>
        ))}
      </div>
      <p className="v16-hint" role="status">
        {leads === null && 'Loading…'}
        {leads === 'failed' && 'Enquiries could not be loaded. Close this and try again.'}
        {Array.isArray(leads) && !shown.length && 'Nobody matches.'}
      </p>
    </Modal>
  );
}
