import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { clientsAPI, enquiriesAPI } from '../../services/api';
import Modal from '../Modal';
import { initials, whatsappNumber } from './format';

/** Ties a lead to a client record. With `convert` it also marks the lead Converted. */
export default function LinkClient({ lead, convert, onClose, onLinked }) {
  const [clients, setClients] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    clientsAPI.list().then(r => setClients(r.data || [])).catch(() => setClients('failed'));
  }, []);

  const save = async (getClientId) => {
    setBusy(true);
    try {
      let res = await enquiriesAPI.linkClient(lead.id, await getClientId());
      if (convert) res = await enquiriesAPI.updateStage(lead.id, 'Converted');
      toast.success(convert ? 'Converted to client' : 'Client linked');
      onLinked(res.data);
    } catch {
      toast.error('Could not finish. Please check the lead and try again.');
      setBusy(false);
    }
  };
  const create = () => save(async () => {
    const res = await clientsAPI.create({ full_name: lead.client_name, phone: lead.phone || null, email: lead.email || null });
    return res.data.id;
  });

  const list = Array.isArray(clients) ? clients : [];
  const phone = whatsappNumber(lead.phone);
  const same = (c) => (phone && whatsappNumber(c.phone) === phone)
    || (lead.email && c.email?.toLowerCase() === lead.email.toLowerCase())
    || c.full_name?.trim().toLowerCase() === lead.client_name?.trim().toLowerCase();
  const query = text.trim().toLowerCase();
  const shown = list.filter(c => (query
    ? [c.full_name, c.phone, c.email].some(v => v?.toLowerCase().includes(query)) : same(c))).slice(0, 8);

  return (
    <Modal title={convert ? 'Convert to client' : 'Link a client'} onClose={onClose} data-testid="v16-link-client">
      <input className="v16-input" autoFocus placeholder="Search clients by name, phone or email"
        aria-label="Search clients" value={text} onChange={e => setText(e.target.value)} />
      <p className="v16-hint" role="status">
        {clients === null && 'Checking for an existing client…'}
        {clients === 'failed' && 'Clients could not be loaded. Close this and try again.'}
        {Array.isArray(clients) && (shown.length
          ? (query ? 'Choose the client:' : 'This may be the same person. Choose them to avoid a second record:')
          : (query ? 'Nobody matches.' : 'No existing client matches this enquiry.'))}
      </p>
      <div>
        {shown.map(c => (
          <button type="button" key={c.id} className="v16-item" disabled={busy} onClick={() => save(async () => c.id)}>
            <span className="v16-avatar">{initials(c.full_name)}</span>
            <span className="v16-item-text"><b>{c.full_name}</b><small>{[c.phone, c.email].filter(Boolean).join(' · ') || 'No contact details'}</small></span>
          </button>
        ))}
      </div>
      <button type="button" className="v16-btn primary" disabled={busy || !Array.isArray(clients)} onClick={create}>
        <Plus size={18} />Create a new client for {lead.client_name}
      </button>
    </Modal>
  );
}
