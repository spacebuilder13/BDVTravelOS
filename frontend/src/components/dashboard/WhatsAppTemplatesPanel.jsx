import React, { useMemo, useState, useEffect } from 'react';
import { MessageCircle, Search, ExternalLink, Check } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '../ui/dialog';
import { useAuth } from '../../contexts/AuthContext';

// Basic WhatsApp templates (Travel Desk spec). The user picks a client and a
// template, the client's details are filled in, and the message opens in
// WhatsApp (wa.me works for both the app and WhatsApp Web) ready to send.
// Placeholders: {name} {destination} {travel_date} {agent} {company}
export const WHATSAPP_TEMPLATES = [
  {
    id: 'enquiry_received',
    label: 'Enquiry received',
    text: 'Hello {name}, thank you for your enquiry about {destination}. I am {agent} from {company} and I will be looking after your trip. I will share options with you shortly. Is this the best number to reach you on?',
  },
  {
    id: 'quote_sent',
    label: 'Quote sent',
    text: 'Hello {name}, I have sent your quotation for {destination} ({travel_date}). Please have a look and let me know if you would like any changes. Happy to get on a call to go through it.',
  },
  {
    id: 'follow_up',
    label: 'Follow-up',
    text: 'Hello {name}, just checking in about your {destination} trip. Have you had a chance to review the plan? Rates and availability can change, so let me know when you are ready and I will hold the best options for you.',
  },
  {
    id: 'documents_needed',
    label: 'Documents needed',
    text: 'Hello {name}, to start your visa and bookings for {destination}, please send clear copies of: passport (front and back) for every traveller, a recent photo with white background, and any other documents we discussed. You can reply here with photos or PDFs.',
  },
  {
    id: 'pre_departure',
    label: 'Pre-departure',
    text: 'Hello {name}, your {destination} trip starts on {travel_date}. Please keep your passport, tickets and hotel vouchers handy, and reach the airport at least 3 hours before an international flight. Wishing you a wonderful journey! {agent}, {company}',
  },
];

const COMPANY_NAMES = {
  BDVV: 'Blue Diamond Voyage',
  BDV: 'Blue Diamond Voyage',
  Glocalique: 'Glocalique',
  LHUK: 'Luxury Honeymoon UK',
  'Luxury Honeymoon UK': 'Luxury Honeymoon UK',
};

// Strip spaces and symbols. A leading 0 or a bare 10-digit number is treated
// as an Indian mobile (most BDV clients); numbers with a country code are kept.
export function toWhatsAppNumber(phone) {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = '91' + digits.slice(1);
  else if (digits.length === 10) digits = '91' + digits;
  return digits;
}

function formatTravelDate(d) {
  if (!d) return 'your travel date';
  try {
    return new Date(d.slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return d; }
}

export function fillTemplate(text, contact, agentName) {
  const values = {
    name: (contact?.name || '').split(' ')[0] || 'there',
    destination: contact?.destination || 'your trip',
    travel_date: formatTravelDate(contact?.travel_date),
    agent: agentName || 'your travel consultant',
    company: COMPANY_NAMES[contact?.company] || 'Blue Diamond Voyage',
  };
  return text.replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m));
}

export default function WhatsAppTemplatesPanel({ open, onClose, enquiries = [] }) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [contact, setContact] = useState(null);
  const [templateId, setTemplateId] = useState(WHATSAPP_TEMPLATES[0].id);
  const [message, setMessage] = useState('');

  // Newest enquiries first; one entry per phone number.
  const contacts = useMemo(() => {
    const seen = new Set();
    return [...enquiries]
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      .filter(e => e.phone && !seen.has(e.phone) && seen.add(e.phone))
      .map(e => ({
        id: e.id, name: e.client_name, phone: e.phone, destination: e.destination,
        travel_date: e.travel_date, company: e.company, stage: e.pipeline_stage,
      }));
  }, [enquiries]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts.slice(0, 6);
    return contacts.filter(c =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.phone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '\u0000') ||
      (c.destination || '').toLowerCase().includes(q)
    ).slice(0, 6);
  }, [contacts, query]);

  // Refill the message whenever the client or template changes.
  useEffect(() => {
    const t = WHATSAPP_TEMPLATES.find(x => x.id === templateId);
    if (t) setMessage(fillTemplate(t.text, contact, user?.name?.split(' ')[0]));
  }, [templateId, contact, user]);

  useEffect(() => {
    if (!open) { setQuery(''); setContact(null); setTemplateId(WHATSAPP_TEMPLATES[0].id); }
  }, [open]);

  const waNumber = toWhatsAppNumber(contact?.phone);
  const canSend = waNumber.length >= 8 && message.trim().length > 0;
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

  const fieldStyle = {
    backgroundColor: 'var(--surface-2)', border: '1px solid var(--stroke)', color: 'var(--app-fg)',
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl w-[96vw] max-h-[90vh] overflow-y-auto" data-testid="whatsapp-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4" style={{ color: 'var(--success)' }} />
            WhatsApp a client
          </DialogTitle>
          <DialogDescription>
            Pick a client and a template. You can edit the message before it opens in WhatsApp.
          </DialogDescription>
        </DialogHeader>

        {/* 1. Client */}
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] font-semibold" style={{ color: 'var(--app-muted)' }}>1 · Client</p>
          {contact ? (
            <div className="flex items-center justify-between rounded-lg px-3 py-2" style={fieldStyle}>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{contact.name}</p>
                <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                  +{waNumber}{contact.destination ? ` · ${contact.destination}` : ''}
                </p>
              </div>
              <button className="text-xs" style={{ color: 'var(--cta)' }} onClick={() => setContact(null)}>Change</button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--app-muted)' }} />
                <input
                  autoFocus
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search by name, phone or destination"
                  className="w-full h-9 pl-8 pr-3 text-sm rounded-lg focus:outline-none"
                  style={fieldStyle}
                  data-testid="whatsapp-client-search"
                />
              </div>
              <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--stroke-soft)' }}>
                {matches.length === 0 ? (
                  <p className="text-xs px-3 py-3" style={{ color: 'var(--app-muted)' }}>No clients with a phone number match.</p>
                ) : matches.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setContact(c)}
                    className="w-full text-left px-3 py-2 flex items-center justify-between"
                    style={{ borderBottom: '1px solid var(--stroke-soft)', color: 'var(--app-fg)' }}
                    onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--cta-5)'; }}
                    onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    <span className="text-sm truncate">{c.name}</span>
                    <span className="text-xs truncate ml-3" style={{ color: 'var(--app-muted)' }}>
                      {[c.destination, c.stage].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 2. Template */}
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] font-semibold" style={{ color: 'var(--app-muted)' }}>2 · Template</p>
          <div className="flex flex-wrap gap-2">
            {WHATSAPP_TEMPLATES.map(t => {
              const active = t.id === templateId;
              return (
                <button
                  key={t.id}
                  onClick={() => setTemplateId(t.id)}
                  className="h-8 px-3 rounded-full text-xs font-medium flex items-center gap-1.5"
                  style={{
                    border: `1px solid ${active ? 'var(--success)' : 'var(--stroke)'}`,
                    backgroundColor: active ? 'var(--success-bg)' : 'transparent',
                    color: active ? 'var(--success)' : 'var(--app-muted)',
                  }}
                  data-testid={`whatsapp-template-${t.id}`}
                >
                  {active && <Check className="w-3 h-3" />}{t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Message */}
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.18em] font-semibold" style={{ color: 'var(--app-muted)' }}>3 · Message</p>
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            rows={6}
            className="w-full text-sm rounded-lg p-3 focus:outline-none resize-y"
            style={fieldStyle}
            data-testid="whatsapp-message"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button onClick={onClose} className="h-9 px-4 rounded-lg text-sm" style={{ border: '1px solid var(--stroke)', color: 'var(--app-muted)' }}>
            Cancel
          </button>
          <a
            href={canSend ? waLink : undefined}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => { if (!canSend) e.preventDefault(); else onClose(); }}
            aria-disabled={!canSend}
            className="h-9 px-4 rounded-lg text-sm font-semibold flex items-center gap-2"
            style={{
              backgroundColor: canSend ? 'var(--success)' : 'var(--surface-3)',
              color: canSend ? '#fff' : 'var(--app-muted)',
              cursor: canSend ? 'pointer' : 'not-allowed',
            }}
            data-testid="whatsapp-open-btn"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in WhatsApp
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
