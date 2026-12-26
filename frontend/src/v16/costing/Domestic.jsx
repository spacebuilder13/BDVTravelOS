import React, { useRef, useState } from 'react';
import { Building2, Car, Plus, X } from 'lucide-react';
import { Tabs } from '../leads/parts';
import Documents from './Documents';
import { GST_METHODS, OCCUPANCY, nightsOf, plusNights } from './draft';
import { Box, Choice, Entry, Pick, Remove, Section, Sum, Total, rupees, useSheet } from './sheet';

const BASIS = [['per_night', 'Per night'], ['package', 'Manual total'], ['included', 'Included']];
const PER = [['trip', 'Per trip'], ['adult', 'Per adult'], ['child', 'Per child'], ['infant', 'Per infant'], ['person', 'Per person'], ['room', 'Per room']];

function Transport({ workings }) {
  const { draft, add } = useSheet();
  return (
    <Section title="02 · Cost for transportation" icon={Car} tone="ride" action={<button type="button" className="v16-btn" onClick={() => add('vehicles')}><Plus size={18} />Add vehicle</button>}>
      <div className="v16-lines">
        {draft.vehicles.map((v, i) => {
          const sums = workings?.vehicles?.[i];
          return (
            <div className="v16-line" key={v.id}>
              <Entry label="Supplier" path={`vehicles.${i}.supplier`} />
              <Entry label="Vehicle details" path={`vehicles.${i}.label`} />
              <Entry label="From" path={`vehicles.${i}.from`} type="date" />
              <Entry label="To" path={`vehicles.${i}.to`} type="date" />
              <Entry label="Purchase ₹" path={`vehicles.${i}.cost`} money />
              <Entry label="Purchase GST %" path={`vehicles.${i}.purchase_gst`} money />
              <Sum label="Purchase GST">{rupees(sums?.purchase_gst)}</Sum>
              <Sum label="Total purchase">{rupees(sums?.purchase)}</Sum>
              <Entry label="Markup ₹" path={`vehicles.${i}.markup`} money />
              <Sum label="With markup">{rupees(sums?.marked_up)}</Sum>
              <Entry label="Sale GST %" path={`vehicles.${i}.sale_gst`} money />
              <Sum label="Sale GST">{rupees(sums?.sale_gst)}</Sum>
              <Sum label="Total with GST">{rupees(sums?.total)}</Sum>
              <Remove kind="vehicles" index={i} name={`vehicle ${i + 1}`} />
            </div>
          );
        })}
        {!draft.vehicles.length && <p className="v16-hint">No vehicle on this trip.</p>}
      </div>
      <Total label="Transport including GST">{rupees(workings?.transport)}</Total>
    </Section>
  );
}

function Hotels({ workings, price }) {
  const { draft, set, add, remove } = useSheet();
  const [who, setWho] = useState('double_room');
  const table = useRef(null);
  const claims = draft.gst_method === 'gst_18';
  const show = (id) => {
    const box = table.current;
    const head = id && box.querySelector(`[data-at=${id}]`);
    const pinned = getComputedStyle(box.querySelector('th')).position === 'sticky' ? box.querySelector('[data-at=dates]').offsetLeft : 0;
    box.scrollTo({ left: head ? head.offsetLeft - pinned : 0, behavior: 'smooth' });
  };
  // Changing the arrival keeps the nights and moves the departure with it.
  const arrive = (i, h, value) => {
    const stay = nightsOf(h.check_in, h.check_out);
    set(`hotels.${i}`, { ...h, check_in: value, check_out: (stay > 0 && plusNights(value, stay)) || h.check_out });
  };
  const line = price?.client.lines.find(l => l.label === (who === 'double_room' ? 'Double room' : OCCUPANCY.find(([key]) => key === who)[1]));
  const heads = claims
    ? ['Our charges ₹', 'Discount ₹', 'Taxable sale', 'Sale GST 18%', 'Purchase GST 18%', 'Total purchase', 'Payable GST', 'Sale incl. GST']
    : ['Supplier tax %', 'Tax', 'Our charges ₹', 'Discount ₹', 'Sale before GST', 'GST', 'Total with GST'];
  return (
    <Section title="03 · Hotels & accommodation" icon={Building2} tone="hotel" action={<button type="button" className="v16-btn" onClick={() => add('hotels')}><Plus size={18} />Add stay</button>}>
      <Pick label="GST method" options={GST_METHODS} value={draft.gst_method} onChange={v => set('gst_method', v)} />
      <p className="v16-hint">{GST_METHODS.find(([key]) => key === draft.gst_method)[2]}</p>
      <Tabs label="Who the price is for" options={OCCUPANCY.map(([id, name]) => ({ id, name }))} value={who} onChange={setWho} />
      <div className="v16-between v16-wrap">
        <p className="v16-hint">Dates and room details are shared by all four. Enter each price for one room or one person.</p>
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={() => show('')}>Stay details</button>
          <button type="button" className="v16-btn" onClick={() => show('cost')}>Costing →</button>
          <button type="button" className="v16-btn" onClick={() => show('total')}>Totals →</button>
        </div>
      </div>
      <div className="v16-grid" ref={table} tabIndex={0} role="region" aria-label="Hotel costing">
        <table>
          <thead><tr>
            <th>Supplier</th><th>City</th><th>Hotel</th><th data-at="dates">Check-in</th><th>Check-out</th><th>Nights</th><th>Room type</th><th>Meal plan</th>
            <th data-at="cost">Price is</th><th>Price ₹</th><th>Purchase</th>
            {heads.map((h, n) => <th key={h} data-at={n === heads.length - 1 ? 'total' : undefined}>{h}</th>)}<th aria-label="Remove" />
          </tr></thead>
          <tbody>
            {draft.hotels.map((h, i) => {
              const at = `hotels.${i}`;
              const cell = `${at}.${who}`;
              const free = h[who].basis === 'included';
              const s = workings?.hotels?.[i]?.[who];
              const name = h.name || `stay ${i + 1}`;
              const box = (key, label, props) => <Box path={`${at}.${key}`} label={`${label}, ${name}`} {...props} />;
              const sum = (value) => <b>{rupees(value)}</b>;
              const cost = (key, label) => (free ? '—' : <Box path={`${cell}.${key}`} label={`${label}, ${name}`} money />);
              return (
                <tr key={h.id}>
                  <td>{box('supplier', 'Supplier')}</td><td>{box('city', 'City')}</td><td className="wide">{box('name', 'Hotel')}</td>
                  <td className="date">{box('check_in', 'Check-in', { type: 'date', onChange: v => arrive(i, h, v) })}</td>
                  <td className="date">{box('check_out', 'Check-out', { type: 'date', min: h.check_in || undefined })}</td>
                  <td className="few"><input className="v16-input v16-num" type="number" min="1" max="366" aria-label={`Nights, ${name}`} disabled={!h.check_in} value={nightsOf(h.check_in, h.check_out) ?? ''}
                    onChange={e => { const to = plusNights(h.check_in, Number(e.target.value)); if (to) set(`${at}.check_out`, to); }} /></td>
                  <td>{box('room', 'Room type')}</td><td>{box('meal', 'Meal plan')}</td>
                  <td className="date"><Choice path={`${cell}.basis`} options={BASIS} label={`Price is, ${name}`} /></td>
                  <td>{cost('rate', 'Price')}</td><td>{sum(s?.purchase)}</td>
                  {claims ? (
                    <><td>{cost('charges', 'Our charges')}</td><td>{cost('discount', 'Discount')}</td><td>{sum(s?.base)}</td><td>{sum(s?.sale_gst)}</td>
                      <td>{sum(s?.credit)}</td><td>{sum(s?.cost)}</td><td>{sum(s && s.sale_gst - s.credit)}</td></>
                  ) : (
                    <><td className="few">{cost('supplier_tax', 'Supplier tax %')}</td><td>{sum(s?.supplier_tax)}</td><td>{cost('charges', 'Our charges')}</td>
                      <td>{cost('discount', 'Discount')}</td><td>{sum(s?.base)}</td><td>{sum(s?.sale_gst)}</td></>
                  )}
                  <td>{sum(s?.sale)}</td>
                  <td><button type="button" className="v16-btn plain" aria-label={`Remove ${name}`} onClick={() => remove('hotels', i)}><X size={16} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!draft.hotels.length && <p className="v16-hint">No hotels yet.</p>}
      </div>
      <p className="v16-hint">Choose Manual total for one fixed price for the stay. Choose Included when another hotel’s manual total already covers it.</p>
      {line && <Total label={`${line.label} incl. its share of transport`}>{rupees(line.unit_price)}</Total>}
      <Entry label="Share the vehicle cost across" path="transport_split" options={[['adults', 'Adults only'], ['adults_and_children', 'Adults and children']]} />
    </Section>
  );
}

export default function Domestic({ workings, price }) {
  const { draft, add } = useSheet();
  return (
    <>
      <Transport workings={workings} />
      <Hotels workings={workings} price={price} />
      <details className="v16-panel v16-cost visa">
        <summary>Additional services · Sightseeing, visa &amp; insurance</summary>
        <div className="v16-cost-body">
          <div className="v16-between"><b>Sightseeing</b><button type="button" className="v16-btn active" onClick={() => add('tours')}><Plus size={18} />Add activity</button></div>
          {!!draft.tours.length && (
            <div className="v16-lines">
              {draft.tours.map((t, i) => (
                <div className="v16-line" key={t.id}>
                  <Entry label="Description" path={`tours.${i}.label`} />
                  <Entry label="Price is" path={`tours.${i}.basis`} options={PER} />
                  <Entry label="Purchase ₹" path={`tours.${i}.cost`} money />
                  <Entry label="Markup ₹" path={`tours.${i}.markup`} money />
                  <Entry label="GST %" path={`tours.${i}.gst`} money />
                  <Remove kind="tours" index={i} name={`activity ${i + 1}`} />
                </div>
              ))}
            </div>
          )}
          <Documents />
        </div>
      </details>
    </>
  );
}
