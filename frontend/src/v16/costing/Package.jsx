import React, { useMemo, useState } from 'react';
import { FileText, Plus, Printer } from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import api from '../../services/api';
import Modal from '../Modal';
import { Field, Panel } from '../leads/parts';
import { newRow } from './draft';
import { quoteFrom, tripDays } from './quote';
import QuotePaper from './QuotePaper';
import { Entry, Remove, useSheet } from './sheet';

const Text = ({ label, value, onChange, wide, rows = 4 }) => <Field label={label} wide={wide}><textarea className="v16-input" rows={rows} value={value} onChange={e => onChange(e.target.value)} /></Field>;

function Plan() {
  const { draft, set } = useSheet();
  const days = tripDays(draft.trip);
  const write = (i, key, value) => {
    const plan = Array.from({ length: Math.max(draft.plan.length, i + 1) }, (_, n) => draft.plan[n] || newRow('plan'));
    set('plan', plan.map((p, n) => (n === i ? { ...p, [key]: value } : p)));
  };
  return (
    <details className="v16-panel v16-card">
      <summary>Travel plan, day by day</summary>
      {!days && <p className="v16-hint">Add the trip’s start and end dates first.</p>}
      {Array.from({ length: days }, (_, i) => (
        <div key={i} className="v16-line plan">
          <Field label={`Day ${i + 1} · ${format(addDays(parseISO(draft.trip.start), i), 'd MMM')}`}><input className="v16-input" placeholder="Place" aria-label={`Place, day ${i + 1}`} value={draft.plan[i]?.city || ''} onChange={e => write(i, 'city', e.target.value)} /></Field>
          <Field label="Plan"><textarea className="v16-input" rows={2} aria-label={`Plan, day ${i + 1}`} value={draft.plan[i]?.text || ''} onChange={e => write(i, 'text', e.target.value)} /></Field>
        </div>
      ))}
    </details>
  );
}

function Words() {
  const { draft: { quote }, set } = useSheet();
  const [note, setNote] = useState('');
  const text = (key, label) => <Text label={label} value={quote[key]} onChange={v => set(`quote.${key}`, v)} />;
  const standard = async () => {
    try {
      const { data } = await api.get('/quote-terms-template');
      const ours = { inclusions: (data.inclusions || []).join('\n'), exclusions: (data.exclusions || []).join('\n'), terms: data.terms_and_conditions || '' };
      const filled = Object.entries(ours).filter(([key, value]) => value && !quote[key].trim());
      if (filled.length) set('quote', { ...quote, ...Object.fromEntries(filled) });
      setNote(filled.length ? 'Added to the empty boxes.' : 'Nothing to add. The boxes already have text, or Settings has no standard text.');
    } catch { setNote('The standard text could not be loaded. Try again.'); }
  };
  return (
    <details className="v16-panel v16-card">
      <summary>Edit remarks, inclusions, child policy & terms</summary>
      <div className="v16-row v16-wrap"><button type="button" className="v16-btn" onClick={standard}>Use standard text from Settings</button><span className="v16-hint" role="status">{note}</span></div>
      <div className="v16-fields two">
        {text('remarks', 'Client remarks')}{text('child_policy', 'Child policy')}{text('inclusions', 'Inclusions')}{text('exclusions', 'Exclusions')}
        <Text label="Terms and conditions" wide rows={6} value={quote.terms} onChange={v => set('quote.terms', v)} />
      </div>
    </details>
  );
}

function Supplements() {
  const { draft, add } = useSheet();
  return (
    <Panel title="Supplementary costs" action={<button type="button" className="v16-btn active" onClick={() => add('extras')}><Plus size={18} />Add supplement</button>}>
      {draft.extras.map((x, i) => (
        <div key={x.id} className="v16-line extra">
          <Entry label="Description" path={`extras.${i}.label`} /><Entry label="Qty" path={`extras.${i}.qty`} money /><Entry label="Final rate ₹" path={`extras.${i}.price`} money />
          <Entry label="Supplier cost / unit ₹" path={`extras.${i}.cost`} money /><Remove kind="extras" index={i} name={x.label || `supplement ${i + 1}`} />
        </div>
      ))}
      <p className="v16-hint">Enter the final price per unit in INR, including applicable taxes. Only add items outside the existing costs. Supplier costs stay private.</p>
    </Panel>
  );
}

export default function Package({ price, workings, reviewed, onReview }) {
  const { draft } = useSheet();
  const [open, setOpen] = useState(false);
  const client = price?.client || null;
  const roe = draft.currency.trim().toUpperCase() === 'INR' ? 1 : workings?.roe;
  const quote = useMemo(() => quoteFrom(draft, client, roe), [draft, client, roe]);
  const expired = draft.quote.valid && draft.quote.valid < format(new Date(), 'yyyy-MM-dd');
  const ready = !!client && !!quote.valid && !expired;
  const status = ready && reviewed ? 'Quotation' : 'Draft';
  return (
    <>
      <div className="v16-between v16-wrap"><h2>Package details</h2><button type="button" className="v16-btn primary" onClick={() => setOpen(true)}><FileText size={18} />Client preview</button></div>
      <div className="v16-panel v16-card"><div className="v16-line three"><Entry label="Quotation reference" path="quote.reference" /><Entry label="Valid until" path="quote.valid" type="date" /></div></div>
      <Words />
      {draft.kind === 'international' && draft.source === 'dmc' ? null : <Plan />}
      <Supplements />
      <div className="v16-panel v16-q-frame"><QuotePaper quote={quote} status={status} /></div>
      <div>
        <label className="v16-check"><input type="checkbox" checked={ready && reviewed} disabled={!ready} onChange={e => onReview(e.target.checked)} /> I reviewed dates, quantities, fares and taxes.</label>
        <p className="v16-hint">{expired ? 'The validity date has passed.' : 'Set a validity date and fix anything listed on the costing sheet first.'} Until this is ticked, the page says Draft. Any change unticks it.</p>
      </div>
      {open && (
        <Modal title="Client preview" onClose={() => setOpen(false)} data-quote="">
          <QuotePaper quote={quote} status={status} />
          <div className="v16-row v16-noprint">
            <button type="button" className="v16-btn" onClick={() => setOpen(false)}>Close</button>
            <button type="button" className="v16-btn primary" onClick={() => window.print()}><Printer size={18} />Print / Save PDF</button>
          </div>
        </Modal>
      )}
    </>
  );
}
