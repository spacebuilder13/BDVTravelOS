import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { FileText, MessageCircle, Plus, UserRound, X } from 'lucide-react';
import { ROLES } from '../constants/roles';
import { useAuth } from '../contexts/AuthContext';
import { clientsAPI, quotesAPI } from '../services/api';
import WhatsAppPicker from './leads/WhatsAppPicker';
import { NAV_SECTIONS, canOpen } from './navigation';

const MAX_RECORDS = 8;
const NO_RECORDS = { items: [], status: 'idle' };
// The server reads the search text as a pattern, so typed symbols must be literal.
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ENQUIRY = {
  key: 'new-enquiry', label: 'New enquiry', icon: Plus, path: '/app/crm', state: { newEnquiry: true }, roles: ROLES.crm,
};
const QUOTE = {
  key: 'new-quote', label: 'New quote', icon: Plus, path: '/app/quotations', state: { newQuote: true }, roles: ROLES.crm,
};
const WHATSAPP = { key: 'whatsapp', label: 'WhatsApp a client', icon: MessageCircle, dialog: 'whatsapp', roles: ROLES.crm };
const FOLLOWED_BY = { dashboard: [ENQUIRY, WHATSAPP], planner: [QUOTE] };

const pagesFor = (role) => NAV_SECTIONS
  .flatMap(s => s.items)
  .flatMap(i => [{ ...i, key: i.id }, ...(FOLLOWED_BY[i.id] || [])])
  .filter(p => canOpen(p.roles, role));

async function findRecords(text) {
  const q = literal(text);
  const [clients, quotes] = await Promise.all([clientsAPI.list({ q }), quotesAPI.list({ q })]);
  return [
    ...(clients.data || []).slice(0, MAX_RECORDS).map(c => ({
      key: `client-${c.id}`, label: c.full_name, icon: UserRound, path: `/app/crm/client/${c.id}`,
    })),
    ...(quotes.data || []).slice(0, MAX_RECORDS).map(x => ({
      key: `quote-${x.id}`, label: [x.client_name, x.destination, x.quote_no].filter(Boolean).join(' · '),
      icon: FileText, path: '/app/quotations', state: { openQuoteId: x.id },
    })),
  ];
}

export default function JumpTo({ open, onOpenChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const listRef = useRef(null);
  const [text, setText] = useState('');
  const [records, setRecords] = useState(NO_RECORDS);
  const [active, setActive] = useState(0);
  const [messaging, setMessaging] = useState(false);
  const query = text.trim();
  const canSearch = canOpen(ROLES.crm, user?.role);

  useEffect(() => { if (!open) { setText(''); setRecords(NO_RECORDS); } }, [open]);

  useEffect(() => {
    setActive(0);
    if (!canSearch || query.length < 2) { setRecords(NO_RECORDS); return undefined; }
    let current = true;
    setRecords({ items: [], status: 'loading' });
    const timer = setTimeout(() => {
      findRecords(query)
        .then(items => current && setRecords({ items, status: 'done' }))
        .catch(() => current && setRecords({ items: [], status: 'failed' }));
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [query, canSearch]);

  const items = useMemo(() => {
    const pages = pagesFor(user?.role).filter(p => p.label.toLowerCase().includes(query.toLowerCase()));
    return [...pages, ...records.items];
  }, [query, records, user]);

  const go = (item) => {
    onOpenChange(false);
    if (item.dialog) { setMessaging(true); return; }
    navigate(item.path, item.state ? { state: item.state } : undefined);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active]); return; }
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!move || !items.length) return;
    e.preventDefault();
    const next = (active + move + items.length) % items.length;
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  };

  if (messaging) return <WhatsAppPicker onClose={() => setMessaging(false)} />;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="v16-shade">
          <Dialog.Content className="v16-panel v16-modal" aria-describedby={undefined} data-testid="v16-search">
            <div className="v16-between">
              <Dialog.Title asChild><h2>Jump to</h2></Dialog.Title>
              <Dialog.Close className="v16-btn plain" aria-label="Close"><X size={18} /></Dialog.Close>
            </div>
            <input autoFocus className="v16-input" placeholder="Find a page, client or quote"
              aria-label="Find a page, client or quote" role="combobox" aria-expanded="true"
              aria-controls="v16-jump-list" aria-activedescendant={items[active] ? `v16-jump-${active}` : undefined}
              value={text} onChange={e => setText(e.target.value)} onKeyDown={onKeyDown} />
            <div className="v16-jump-list" id="v16-jump-list" role="listbox" ref={listRef}>
              {items.map((item, i) => {
                const Icon = item.icon;
                return (
                  <button type="button" key={item.key} id={`v16-jump-${i}`} role="option" aria-selected={i === active}
                    tabIndex={-1} className="v16-nav" onMouseMove={() => setActive(i)} onClick={() => go(item)}>
                    <Icon size={18} />{item.label}
                  </button>
                );
              })}
            </div>
            <p className="v16-hint" role="status">
              {records.status === 'loading' && 'Searching clients and quotes…'}
              {records.status === 'failed' && 'Clients and quotes could not be searched. Please try again.'}
              {records.status !== 'loading' && records.status !== 'failed' && query && !items.length && 'Nothing found.'}
            </p>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
