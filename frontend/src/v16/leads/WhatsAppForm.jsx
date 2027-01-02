import React, { useMemo, useState } from 'react';
import { MessageCircle, UserRound } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Modal from '../Modal';
import { firstWord, whatsappNumber } from './format';
import { Tabs } from './parts';

const about = (to, place) => (place ? ` ${to} ${place}` : '');
const TEMPLATES = [
  { id: 'Enquiry received',  text: p => `thank you for your enquiry${about('about', p)}.` },
  { id: 'Quote sent',        text: p => `I’ve shared your proposal${about('for', p)}.` },
  { id: 'Follow-up',         text: p => `would you like to discuss your trip${about('to', p)}?` },
  { id: 'Documents needed',  text: p => `could you share the remaining documents${about('for', p)}?` },
  { id: 'Pre-departure',     text: p => `your travel pack is ready${about('for', p)}.` },
];

/** Prepares a WhatsApp draft, from `text` when given. The advisor presses send in WhatsApp. */
export default function WhatsAppForm({ name, phone, destination, stage, text, onClose }) {
  const { user } = useAuth();
  const write = (id) => {
    const template = TEMPLATES.find(t => t.id === id);
    return `Hello ${firstWord(name)}, ${template.text(destination)}\n\n${firstWord(user?.name)} · Blue Diamond Voyage`;
  };
  const [template, setTemplate] = useState({ Quoted: 'Quote sent', 'Follow-up': 'Follow-up' }[stage] || 'Enquiry received');
  const [message, setMessage] = useState(() => text || write(template));
  const number = useMemo(() => whatsappNumber(phone), [phone]);

  const choose = (id) => { setTemplate(id); setMessage(write(id)); };
  const open = () => {
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    onClose();
  };

  return (
    <Modal title="WhatsApp a client" onClose={onClose} data-testid="v16-whatsapp">
      <div className="v16-item">
        <span className="v16-tile blue"><UserRound size={18} /></span>
        <span className="v16-item-text"><b>{name}</b><small>{destination || 'No destination yet'}</small></span>
      </div>
      {!text && <Tabs label="Message" options={TEMPLATES} value={template} onChange={choose} />}
      <textarea className="v16-input" rows={6} aria-label="Message" value={message} onChange={e => setMessage(e.target.value)} />
      <p className="v16-hint">
        {number ? `Opens a draft to +${number}. You press send in WhatsApp.`
          : 'There is no usable number on this record, so WhatsApp will ask you to choose a contact.'}
      </p>
      <div className="v16-row">
        <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
        <button type="button" className="v16-btn primary" onClick={open} disabled={!message.trim()}>
          <MessageCircle size={18} />Open in WhatsApp
        </button>
      </div>
    </Modal>
  );
}
