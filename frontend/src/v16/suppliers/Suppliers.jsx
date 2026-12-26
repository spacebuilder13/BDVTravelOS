import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { quickLinksAPI } from '../../services/api';
import { sourcesAPI } from '../../services/sourcesAPI';
import { listTrips } from '../../services/tripAPI';
import Modal from '../Modal';
import { dateTime } from '../leads/format';
import { PageHead, PageState, Panel, Tabs } from '../leads/parts';
import { useRecord } from '../leads/useRecord';
import LinkForm from './LinkForm';
import PriceForm from './PriceForm';
import { GROUPS, groupOf, siteName, webAddress } from './groups';

const fetchPage = async () => {
  // The links are useful even when the trips can't be read.
  const [links, trips] = await Promise.all([quickLinksAPI.list(), listTrips().catch(() => [])]);
  return { links: links.data, trips: trips || [] };
};
const money = (s) => (s.captured_price == null ? 'No price' : `${s.captured_currency || 'INR'} ${Number(s.captured_price).toLocaleString('en-IN')}`);

function SavedPrices({ trips, tripId, onTrip, version, onAsk }) {
  const [state, setState] = useState({ list: [], status: 'idle' });
  const load = useCallback(() => {
    if (!tripId) { setState({ list: [], status: 'idle' }); return undefined; }
    let current = true;
    setState({ list: [], status: 'loading' });
    sourcesAPI.list({ trip_id: tripId })
      .then(list => current && setState({ list, status: 'ready' }))
      .catch(() => current && setState({ list: [], status: 'failed' }));
    return () => { current = false; };
  }, [tripId]);
  useEffect(() => load(), [load, version]);
  return (
    <Panel title="Saved prices">
      <select className="v16-input v16-find" aria-label="Trip" value={tripId} onChange={e => onTrip(e.target.value)}>
        <option value="">Choose a trip</option>
        {trips.map(t => <option key={t.id} value={t.id}>{[t.client_name, t.quote_no || t.trip_title].filter(Boolean).join(' · ')}</option>)}
      </select>
      {state.status === 'loading' && <p className="v16-hint" role="status">Loading…</p>}
      {state.status === 'failed' && <p className="v16-error" role="alert">The saved prices could not be loaded. <button type="button" className="v16-link" onClick={load}>Try again</button></p>}
      {state.status === 'ready' && !state.list.length && <p className="v16-hint">No prices saved for this trip yet.</p>}
      {state.list.length > 0 && (
        <div>
          {state.list.map(s => (
            <div className="v16-item" key={s.id}>
              <span className="v16-item-text"><b>{money(s)} · {siteName(s.url)}</b><small>{[s.notes, s.captured_by, dateTime(s.captured_at)].filter(Boolean).join(' · ')}</small></span>
              {webAddress(s.url) && <a className="v16-btn plain" href={webAddress(s.url)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${siteName(s.url)}`} title="Open source"><ExternalLink size={18} /></a>}
              <button type="button" className="v16-btn plain" aria-label={`Remove price from ${siteName(s.url)}`} title="Remove" onClick={() => onAsk({ kind: 'price', id: s.id, name: `${money(s)} from ${siteName(s.url)}` })}><Trash2 size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Remove({ item, onClose, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      if (item.kind === 'price') await sourcesAPI.delete(item.id); else await quickLinksAPI.delete(item.id);
      toast.success('Removed');
      onRemoved(item);
    } catch {
      toast.error('Could not remove it. Please try again.');
      setBusy(false);
    }
  };
  return (
    <Modal title={item.kind === 'price' ? 'Remove this price?' : 'Remove this quick link?'} onClose={onClose}>
      <p>{item.name} will be removed for the whole team.</p>
      <div className="v16-row">
        <button type="button" className="v16-btn" onClick={onClose}>Keep it</button>
        <button type="button" className="v16-btn v16-danger" disabled={busy} onClick={remove}><Trash2 size={18} />Remove</button>
      </div>
    </Modal>
  );
}

export default function Suppliers() {
  const { data, status, update, reload } = useRecord(fetchPage);
  const [text, setText] = useState('');
  const [group, setGroup] = useState('');
  const [tripId, setTripId] = useState('');
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState(null); // 'link', 'price' or something to remove
  const close = () => setDialog(null);
  const head = (
    <PageHead title="Supplier Browser" hint="Open a supplier, and save its price and source against a trip">
      <button type="button" className="v16-btn primary" disabled={!data} onClick={() => setDialog('link')}><Plus size={18} />Add quick link</button>
    </PageHead>
  );
  if (!data) return <div>{head}<PageState failed={status === 'failed'} onRetry={reload} /></div>;

  const { links, trips } = data;
  const query = text.trim().toLowerCase();
  const shown = links.filter(l => !query || [l.label, l.url].some(v => v?.toLowerCase().includes(query)));
  const groups = GROUPS.map(g => ({ ...g, links: shown.filter(l => groupOf(l) === g) })).filter(g => g.links.length && (!group || g.id === group));
  const used = GROUPS.filter(g => links.some(l => groupOf(l) === g));

  return (
    <div data-testid="v16-suppliers">
      {head}
      <div className="v16-stack">
        <section className="v16-panel v16-card">
          <div className="v16-between v16-supplier-tools">
            <input className="v16-input" type="search" placeholder="Search suppliers" aria-label="Search suppliers" value={text} onChange={e => setText(e.target.value)} />
            <button type="button" className="v16-btn active" disabled={!trips.length} onClick={() => setDialog('price')}><Link2 size={18} />Save price to trip</button>
          </div>
          {used.length > 1 && <Tabs label="Type" options={[{ id: '', name: 'All' }, ...used]} value={group} onChange={setGroup} />}
          {groups.length ? (
            <div className="v16-suppliers">
              {groups.map(g => (
                <section key={g.id}>
                  <h2>{g.name}</h2>
                  <ul>
                    {g.links.map(l => (
                      <li key={l.id}>
                        {webAddress(l.url)
                          ? <a href={webAddress(l.url)} target="_blank" rel="noopener noreferrer" title={siteName(l.url)}><span>{l.label}</span><ArrowUpRight size={17} aria-label="opens in a new tab" /></a>
                          : <span title="This address can’t be opened">{l.label}</span>}
                        <button type="button" className="v16-btn plain" aria-label={`Remove ${l.label}`} title="Remove" onClick={() => setDialog({ kind: 'link', id: l.id, name: l.label })}><Trash2 size={16} /></button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : <div className="v16-empty">{links.length ? 'Nothing matches this search.' : 'No quick links yet. Add the suppliers your team uses.'}</div>}
        </section>
        {trips.length > 0 && <SavedPrices trips={trips} tripId={tripId} onTrip={setTripId} version={version} onAsk={setDialog} />}
      </div>
      {dialog === 'link' && <LinkForm links={links} onClose={close} onSaved={l => { update({ links: [...links, l] }); close(); }} />}
      {dialog === 'price' && <PriceForm trips={trips} tripId={tripId} onClose={close} onSaved={id => { setTripId(id); setVersion(v => v + 1); close(); }} />}
      {dialog?.kind && (
        <Remove item={dialog} onClose={close} onRemoved={(item) => {
          if (item.kind === 'price') setVersion(v => v + 1); else update({ links: links.filter(l => l.id !== item.id) });
          close();
        }} />
      )}
    </div>
  );
}
