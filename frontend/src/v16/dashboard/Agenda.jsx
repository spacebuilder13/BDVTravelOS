import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, CircleCheck, Maximize2, Minimize2 } from 'lucide-react';
import { ROLES } from '../../constants/roles';
import { Tabs, Tag } from '../leads/parts';
import { canOpen } from '../navigation';
import { show } from './days';
import { SERVICES, plural } from './services';

const PAGES = {
  enquiry: { roles: ROLES.crm, to: id => `/app/crm/lead/${id}` },
  client: { roles: ROLES.crm, to: id => `/app/crm/client/${id}` },
  quote: { roles: ROLES.crm, to: () => '/app/quotations', state: id => ({ openQuoteId: id }) },
  visa: { roles: ROLES.visa, to: id => `/app/visa/${id}` },
  transport: { roles: ROLES.transport, to: () => '/app/transport' },
};

const SHOWS = {
  all: () => true,
  urgent: i => i.urgent,
  mine: i => i.mine,
  done: i => i.done,
};

function Row({ item, role, wide, onDone }) {
  const { icon: Icon, tone } = SERVICES.find(s => s.id === item.service);
  const page = PAGES[item.link?.type];
  const text = (
    <>
      <b>{item.title}</b>
      <small>{[item.client, item.detail, wide && item.advisor].filter(Boolean).join(' · ')}</small>
    </>
  );
  return (
    <li className="v16-item">
      <time>{item.time || 'All day'}</time>
      <span className={`v16-tile ${tone}`}><Icon size={17} /></span>
      {page && canOpen(page.roles, role)
        ? <Link className="v16-item-text" to={page.to(item.link.id)} state={page.state?.(item.link.id)}>{text}</Link>
        : <span className="v16-item-text">{text}</span>}
      {item.urgent && <Tag tone="red">Urgent</Tag>}
      {item.done && <Tag tone="green">Done</Tag>}
      {item.service === 'Task' && (item.done
        ? <CheckCheck size={18} aria-hidden="true" />
        : <button type="button" className="v16-btn plain" aria-label={`Mark done: ${item.title}`} title="Mark done" onClick={() => onDone(item)}><CircleCheck size={18} /></button>)}
    </li>
  );
}

export default function Agenda({ day, items, status, role, full, onFull, service, onService, tab, onTab, earlier, onEarlier, onDone, onRetry }) {
  const [text, setText] = useState('');
  const [advisor, setAdvisor] = useState('');
  const query = text.trim().toLowerCase();
  const advisors = [...new Set(items.map(i => i.advisor).filter(Boolean))].sort();
  const shown = items.filter(i => SHOWS[tab](i)
    && (!service || i.service === service)
    && (!full || !advisor || i.advisor === advisor)
    && (!query || [i.title, i.client, i.detail, i.advisor, i.service].some(v => v?.toLowerCase().includes(query))));
  const tabs = [
    { id: 'all', name: `All ${items.length}` }, { id: 'urgent', name: `Urgent ${items.filter(i => i.urgent).length}` },
    { id: 'mine', name: 'Mine' }, { id: 'done', name: 'Done' },
  ];

  return (
    <section className={`v16-panel v16-card v16-agenda${full ? ' full' : ''}`} data-testid="v16-agenda">
      <div className="v16-between">
        <h2>{show(day, 'EEE d MMM')} · Agenda</h2>
        <button type="button" className="v16-btn plain" onClick={() => onFull(!full)}>
          {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}{full ? 'Calendar' : 'Expand'}
        </button>
      </div>
      <Tabs label="Show" options={tabs} value={tab} onChange={onTab} />
      <div className="v16-row v16-agenda-find">
        <input className="v16-input" type="search" placeholder="Search client or service" aria-label="Search client or service"
          value={text} onChange={e => setText(e.target.value)} />
        <select className="v16-input" aria-label="Service" value={service} onChange={e => onService(e.target.value)}>
          <option value="">All services</option>
          {SERVICES.map(s => <option key={s.id}>{s.id}</option>)}
        </select>
        {full && (
          <select className="v16-input" aria-label="Advisor" value={advisor} onChange={e => setAdvisor(e.target.value)}>
            <option value="">All advisors</option>
            {advisors.map(a => <option key={a}>{a}</option>)}
          </select>
        )}
      </div>
      {earlier?.count > 0 && (
        <button type="button" className="v16-btn v16-earlier" onClick={onEarlier}>
          {plural(earlier.count, 'item')} overdue from earlier days
        </button>
      )}
      {status === 'failed' && (
        <div className="v16-empty" role="alert">The agenda could not be loaded.<button type="button" className="v16-btn" onClick={onRetry}>Try again</button></div>
      )}
      {status === 'loading' && <div className="v16-empty" role="status">Loading…</div>}
      {status === 'ready' && (shown.length
        ? <ul tabIndex={0} aria-label="Agenda items">{shown.map(i => <Row key={i.id} item={i} role={role} wide={full} onDone={onDone} />)}</ul>
        : <div className="v16-empty">{items.length ? 'No items match this view.' : 'Nothing on this day.'}</div>)}
    </section>
  );
}
