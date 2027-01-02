import React, { useEffect, useRef } from 'react';
import { BriefcaseBusiness, Building2, Car, FileCheck2, FileText, Map, Plus } from 'lucide-react';
import { cleanHtml, textToHtml } from './cleanHtml';
import Documents from './Documents';
import { DMC_AREAS, nightsOf } from './draft';
import { Entry, PersonPrices, Pick, Remove, Section, Sum, Total, amount, rupees, useSheet } from './sheet';

/** Keeps pasted paragraphs, lists and tables. Only cleaned content reaches the page or the draft. */
function PasteArea({ name, label }) {
  const { draft, set } = useSheet();
  const box = useRef(null);
  const value = draft.dmc.copy[name];
  useEffect(() => { if (box.current.innerHTML !== value && document.activeElement !== box.current) box.current.innerHTML = cleanHtml(value); }, [value]);
  const keep = () => set(`dmc.copy.${name}`, box.current.textContent.trim() || box.current.querySelector('table') ? cleanHtml(box.current.innerHTML) : '');
  const paste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    document.execCommand('insertHTML', false, html ? cleanHtml(html) : textToHtml(e.clipboardData.getData('text/plain')));
    keep();
  };
  return (
    <div className="v16-cost-card">
      <b id={`dmc-${name}`}>{label}</b>
      <div ref={box} className="v16-paste" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-labelledby={`dmc-${name}`}
        data-empty={!value || undefined} onInput={keep} onPaste={paste} onDrop={e => e.preventDefault()} />
    </div>
  );
}

function Dmc() {
  return (
    <Section title="04 · DMC quote" icon={BriefcaseBusiness} tone="land">
      <p className="v16-hint">Paste client-ready content into each box. Empty boxes are left out of the quote. Remove confidential supplier details first.</p>
      <div className="v16-two">{DMC_AREAS.map(([key, label]) => <PasteArea key={key} name={key} label={label} />)}</div>
      <div className="v16-cost-card">
        <b>Private costing</b>
        <p className="v16-hint">Enter the supplier amount once, without any services already priced above.</p>
        <div className="v16-line three">
          <Entry label="DMC name" path="dmc.name" />
          <Entry label="Agreed amount · land currency" path="dmc.amount" money />
          <Entry label="Price basis" path="dmc.basis" options={[['person', 'Per person'], ['group', 'Whole group']]} />
        </div>
      </div>
    </Section>
  );
}

function Services({ kind, title, icon, tone, more }) {
  const { draft, add } = useSheet();
  return (
    <Section title={title} icon={icon} tone={tone} action={<button type="button" className="v16-btn" onClick={() => add(kind)}><Plus size={18} />{more}</button>}>
      <div className="v16-lines">
        {draft[kind].map((r, i) => (
          <div className="v16-line service" key={r.id}>
            <Entry label="Description" path={`${kind}.${i}.label`} />
            <PersonPrices path={`${kind}.${i}`} label="Cost / person" />
            <Remove kind={kind} index={i} name={r.label || `row ${i + 1}`} />
          </div>
        ))}
        {!draft[kind].length && <p className="v16-hint">None added.</p>}
      </div>
    </Section>
  );
}

function Final({ workings: w, price, dmc }) {
  const { draft } = useSheet();
  const perPerson = draft.charges_basis === 'person' && !dmc;
  const code = draft.currency.toUpperCase();
  const people = price?.client.per_person;
  const inLand = (n) => amount(n / w.roe);
  const rows = [['Flights', 'flights'], ['Visa & insurance', 'documents'], ['Land package incl. GST', 'land'], ['TCS', 'tcs'], ['Total per person', 'total']];
  return (
    <Section title={`${dmc ? '05' : '07'} · Final package cost`} icon={FileText} tone="final">
      <div className="v16-line">
        {perPerson ? <PersonPrices path="charges" label="Our charges" /> : <Entry label="Our charges" path="charges.adult" money />}
        <Entry label="Charge basis" path="charges_basis" options={[['person', 'Per person'], ['group', 'Whole group']]} />
        <Entry label="Charge currency" path="charges_in" options={[['land', 'Land currency'], ['inr', 'INR']]} />
        <Entry label="GST on land %" path="gst" money />
        <Entry label="TCS on land incl. GST %" path="tcs" money />
      </div>
      <p className="v16-hint">Confirm rates and taxes before issuing.</p>
      {w && (
        <dl className="v16-cost-facts" aria-label="Staff only">
          {[[dmc ? 'DMC amount' : 'Land purchase', `${code} ${amount(w.land_purchase)}`], ['Purchase in INR', rupees(w.land_purchase_inr)], ['Our charges', rupees(w.charges)],
            ['Land GST', rupees(w.gst)], ['TCS', rupees(w.tcs)], ['Flights', rupees(w.flights)], ['Visa & insurance', rupees(w.documents)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {people ? (
        <>
          <div className="v16-grid plain">
            <table>
              <thead><tr><th>Price per person · {code}</th>{people.map(p => <th key={p.who}>{p.who === 'adult' ? 'Adult' : `${p.who[0].toUpperCase()}${p.who.slice(1)} cost`}</th>)}</tr></thead>
              <tbody>
                {rows.map(([name, key]) => <tr key={key} className={key === 'total' ? 'strong' : undefined}><td>{name}</td>{people.map(p => <td key={p.who}>{inLand(p[key])}</td>)}</tr>)}
                <tr><td>No. of pax</td>{people.map(p => <td key={p.who}>{p.qty}</td>)}</tr>
                <tr className="strong"><td>Total amount</td>{people.map(p => <td key={p.who}>{inLand(p.total * p.qty)}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <div className="v16-cost-grand"><span>Total package cost</span><b>{code} {inLand(price.client.total)}</b></div>
          <p className="v16-hint">{code !== 'INR' && `1 ${code} = ₹${w.roe.toFixed(4)} · `}INR equivalent {rupees(price.client.total)}</p>
        </>
      ) : <Total label="Total package cost">Pending</Total>}
    </Section>
  );
}

export default function International({ workings, price }) {
  const { draft, set, add } = useSheet();
  const dmc = draft.source === 'dmc';
  const code = draft.currency.toUpperCase();
  const people = price?.client.per_person;
  const roe = code === 'INR' ? 1 : workings?.roe;
  return (
    <>
      <Section title="02 · Visa & insurance" icon={FileCheck2} tone="visa">
        <Documents />
        {people && <Total label="Visa and insurance per person">{people.map(p => `${p.who[0].toUpperCase()}${p.who.slice(1)} ${rupees(p.documents)}`).join(' · ')}</Total>}
      </Section>
      <Section title="03 · Package options" icon={BriefcaseBusiness} tone="land">
        <div className="v16-row v16-pick"><button type="button" className="v16-btn primary" aria-pressed="true">Land only</button><button type="button" className="v16-btn" disabled>Cruise + land · coming later</button></div>
        <Pick label="Costing method" options={[['itemised', 'Itemised costing'], ['dmc', 'DMC quote']]} value={draft.source} onChange={v => set('source', v)} />
        <p className="v16-hint">Each method keeps its own land details and price. Flights, visa and insurance are shared.</p>
        <div className="v16-line four">
          <Entry label="Land currency" path="currency" maxLength={3} onChange={v => set('currency', v.toUpperCase())} />
          <Entry label="Your rate · ₹ per unit" path="roe" money disabled={code === 'INR'} />
          <Entry label="Rate adjustment" path="roe_adjustment" money disabled={code === 'INR'} />
          <Entry label="Rate date" path="roe_date" type="date" />
        </div>
        <Total label={`Effective rate · 1 ${code}`}>{roe > 0 ? `₹${roe.toFixed(4)}` : 'Pending'}</Total>
      </Section>
      {dmc ? <Dmc /> : (
        <>
          <Section title="04 · Hotels & accommodation" icon={Building2} tone="hotel" action={<button type="button" className="v16-btn" onClick={() => add('stays')}><Plus size={18} />Add stay</button>}>
            <p className="v16-hint">Enter the price for the entire stay per person in the land currency. Nights are worked out from the dates.</p>
            <div className="v16-lines">
              {draft.stays.map((h, i) => {
                const n = nightsOf(h.from, h.to);
                return (
                  <div className="v16-line" key={h.id}>
                    <Entry label="Destination" path={`stays.${i}.city`} />
                    <Entry label="Hotel" path={`stays.${i}.name`} />
                    <Entry label="From" path={`stays.${i}.from`} type="date" />
                    <Entry label="To" path={`stays.${i}.to`} type="date" min={h.from || undefined} />
                    <Sum label="Nights">{n > 0 ? n : '—'}</Sum>
                    <Entry label="Room type" path={`stays.${i}.room`} />
                    <Entry label="Meal plan" path={`stays.${i}.meal`} />
                    <PersonPrices path={`stays.${i}`} label="Cost / person" />
                    <Remove kind="stays" index={i} name={h.name || `stay ${i + 1}`} />
                  </div>
                );
              })}
              {!draft.stays.length && <p className="v16-hint">No hotels yet.</p>}
            </div>
          </Section>
          <Services kind="activities" title="05 · Activities" icon={Map} tone="activity" more="Add activity" />
          <Services kind="rides" title="06 · Transport" icon={Car} tone="ride" more="Add transport" />
        </>
      )}
      <Final workings={workings} price={price} dmc={dmc} />
    </>
  );
}
