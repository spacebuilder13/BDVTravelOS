import React, { useCallback, useMemo, useState } from 'react';
import { Download, FileText, Plus } from 'lucide-react';
import Modal from '../Modal';
import { shortDate } from '../leads/format';
import { PageHead, Panel, Tabs } from '../leads/parts';
import { useLeaveGuard } from '../useLeaveGuard';
import Domestic from './Domestic';
import Flights from './Flights';
import International from './International';
import Package from './Package';
import Start from './Start';
import { newRow, nightsOf, toFile } from './draft';
import { Entry, Section, Sheet, rupees, setAt } from './sheet';
import { usePrice } from './usePrice';

function Travellers() {
  const { kind } = React.useContext(Sheet).draft;
  return (
    <Panel title="Travellers" action={<small className="v16-hint">From the enquiry</small>}>
      <div className="v16-line">
        <Entry label="Adults" path="pax.adults" money />
        <Entry label={kind === 'domestic' ? 'Children with bed' : 'Children'} path="pax.children_with_bed" money />
        {kind === 'domestic' && <Entry label="Children without bed" path="pax.children_without_bed" money />}
        <Entry label="Infants" path="pax.infants" money />
        {kind === 'domestic' && <Entry label="Double rooms" path="rooms" money />}
      </div>
      {kind === 'international' && <p className="v16-hint">Blank child or infant prices use the adult price. Enter 0 for a free service.</p>}
    </Panel>
  );
}

function Summary({ draft, price }) {
  const { client: c, internal: s } = price || {};
  const nights = (draft.kind === 'domestic' ? draft.hotels.map(h => nightsOf(h.check_in, h.check_out)) : draft.stays.map(h => nightsOf(h.from, h.to))).reduce((a, n) => a + (n > 0 ? n : 0), 0);
  const facts = (rows) => <dl className="v16-cost-list">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  return (
    <Section title="Costing summary" icon={FileText} tone="final" action={<span className="v16-tag blue">{draft.kind === 'domestic' ? 'Domestic' : 'International'}</span>}>
      {facts([
        ...(draft.source === 'dmc' && draft.kind === 'international' ? [] : [['Stay', `${nights} night${nights === 1 ? '' : 's'}`]]), ['Flights', rupees(c?.flights)],
        ['Visa & insurance', rupees(c?.documents)], ['Land incl. GST', rupees(c?.land)], ...(draft.extras.length ? [['Supplementary costs', rupees(c?.extras)]] : []), ...(draft.kind === 'international' ? [['TCS', rupees(c?.tcs)]] : []),
      ])}
      <div className="v16-cost-client"><span>Client total · INR</span><strong data-testid="v16-client-total">{c ? rupees(c.total) : 'Pending'}</strong></div>
      <h3 className="v16-section">Internal only</h3>
      {facts([['Supplier payable', rupees(s?.supplier_cost)], ['Purchase GST', rupees(s?.purchase_gst)], ['Sales GST', rupees(s?.sale_gst)], ['Purchase GST credit', rupees(s?.gst_credit)], ['Net GST payable', rupees(s?.gst_payable)], ['Agency contribution', rupees(s?.margin)]])}
      <p className="v16-hint">Test figures. The tax rules here still need your accountant’s sign-off before any client quote uses them.</p>
    </Section>
  );
}

function Editor({ start, onDirty, onNew }) {
  const [draft, setDraft] = useState(start);
  const { price, workings, problems, working, failed, retry } = usePrice(draft);
  const [tab, setTab] = useState('costing');
  const [reviewed, setReviewed] = useState(false);
  const change = useCallback((next) => { setDraft(next); setReviewed(false); onDirty(true); }, [onDirty]);
  const sheet = useMemo(() => ({
    draft,
    set: (path, value) => change(d => setAt(d, path, value)),
    add: (kind) => change((d) => {
      const row = newRow(kind);
      const last = d[kind][d[kind].length - 1];
      // The next stay starts the day the last one ends.
      if (kind === 'hotels') Object.assign(row, { check_in: last ? last.check_out : d.trip.start, supplier: last?.supplier || '' });
      if (kind === 'stays') row.from = last ? last.to : d.trip.start;
      return { ...d, [kind]: [...d[kind], row] };
    }),
    remove: (kind, index) => change(d => ({ ...d, [kind]: d[kind].filter((_, i) => i !== index) })),
  }), [draft, change]);
  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toFile(draft)], { type: 'application/json' }));
    link.download = `costing-${(draft.trip.client_name || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    onDirty(false);
  };
  const { trip } = draft;
  const Trip = draft.kind === 'domestic' ? Domestic : International;
  return (
    <Sheet.Provider value={sheet}>
      <PageHead title="Trip costing" hint={[trip.client_name, trip.destination].filter(Boolean).join(' · ')}>
        <button type="button" className="v16-btn active" onClick={onNew}><Plus size={18} />New costing</button>
        <button type="button" className="v16-btn primary" onClick={download}><Download size={18} />Download draft</button>
      </PageHead>
      <Tabs label="Trip costing" options={[{ id: 'costing', name: 'Costing' }, { id: 'package', name: 'Quote / package details' }]} value={tab} onChange={setTab} />
      <div className="v16-stack v16-under-tabs">
        <p className="v16-panel v16-card v16-costing-note"><b>For testing only.</b> Nothing here is saved to TravelOS or used in a client quote. Download the draft to keep your work. It holds supplier prices, so don’t send it to a client.</p>
        {tab === 'costing' && <><details className="v16-panel v16-card">
          <summary>Enquiry · {[trip.client_name, trip.destination, trip.start && shortDate(trip.start)].filter(Boolean).join(' · ')}</summary>
          <div className="v16-line">
            <Entry label="Client" path="trip.client_name" /><Entry label="Destination" path="trip.destination" />
            <Entry label="Start" path="trip.start" type="date" /><Entry label="End" path="trip.end" type="date" /><Entry label="Private notes" path="trip.notes" />
          </div>
        </details>
        <Travellers />
        <Flights workings={workings} price={price} />
        <Trip workings={workings} price={price} /></>}
        {tab === 'package' && <Package price={price} workings={workings} reviewed={reviewed} onReview={setReviewed} />}
        {failed && <div className="v16-panel v16-card v16-between" role="alert"><span className="v16-error">The price could not be worked out. Your entries are still here.</span><button type="button" className="v16-btn" onClick={retry}>Try again</button></div>}
        {!!problems.length && <div className="v16-panel v16-card" data-testid="v16-to-fix"><h2>Before this has a price</h2><ul className="v16-fix">{problems.map(p => <li key={p}>{p}</li>)}</ul></div>}
        <div aria-busy={working}><Summary draft={draft} price={price} /></div>
      </div>
    </Sheet.Provider>
  );
}

export default function Costing() {
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const { next, stay, leave } = useLeaveGuard(dirty);
  const begin = (d) => { setDraft(d); setDirty(false); };
  return (
    <div data-testid="v16-costing">
      {draft ? <Editor start={draft} onDirty={setDirty} onNew={() => leave(() => begin(null))} /> : <Start onStart={begin} />}
      {next && (
        <Modal title="Leave this costing?" onClose={stay}>
          <p>It isn’t saved in TravelOS. Download the draft first if you want to keep it.</p>
          <div className="v16-row">
            <button type="button" className="v16-btn" onClick={stay}>Stay here</button>
            <button type="button" className="v16-btn v16-danger" onClick={() => { stay(); next(); }}>Leave without a draft</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
