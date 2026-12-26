import React, { useEffect, useState } from 'react';
import { Plane, Plus } from 'lucide-react';
import { Entry, PersonPrices, Remove, Section, Total, rupees, useSheet } from './sheet';

/** A picture of the fare to copy from. It stays in this tab only: it is not uploaded, saved or put in the draft file. */
function Screenshot() {
  const [shot, setShot] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const take = (file) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('Choose a PNG, JPG or WebP picture.'); return; }
    setError('');
    setShot({ url: URL.createObjectURL(file), name: file.name });
  };
  return (
    <div className="v16-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); take(e.dataTransfer.files[0]); }}>
      <div className="v16-between">
        <div><b>Drop a flight screenshot here</b><p className="v16-hint">For your reference only. It stays on this screen and is not saved. Type the fare once in the flight rows.</p></div>
        <label className="v16-btn">Browse images<input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={e => { take(e.target.files[0]); e.target.value = ''; }} /></label>
      </div>
      {error && <p className="v16-error" role="alert">{error}</p>}
      {shot && <><img src={shot.url} alt={`Flight reference: ${shot.name}`} /><button type="button" className="v16-btn" onClick={() => setShot(null)}>Remove picture</button></>}
    </div>
  );
}

export default function Flights({ workings, price }) {
  const { draft, add } = useSheet();
  const domestic = draft.kind === 'domestic';
  const people = price?.client.per_person;
  const typed = draft.flights.reduce((sum, f) => sum + (Number(String(f.adult).replace(/[,\s₹]/g, '')) || 0), 0);
  return (
    <Section title="01 · Flight & fare details" icon={Plane} tone="flight" action={<button type="button" className="v16-btn" onClick={() => add('flights')}><Plus size={18} />Add flight</button>}>
      <Screenshot />
      <div className="v16-lines">
        {draft.flights.map((f, i) => (
          <div className="v16-line" key={f.id}>
            <Entry label="Date" path={`flights.${i}.date`} type="date" />
            <Entry label="Departure" path={`flights.${i}.from`} />
            <Entry label="Time" path={`flights.${i}.dep_time`} placeholder="09:00" />
            <Entry label="Arrival" path={`flights.${i}.to`} />
            <Entry label="Arrival time" path={`flights.${i}.arr_time`} placeholder="10:05" />
            <Entry label="Airline" path={`flights.${i}.airline`} />
            <Entry label="Baggage" path={`flights.${i}.baggage`} />
            <Entry label="Class" path={`flights.${i}.flight_class`} />
            {domestic ? <Entry label="Fare / person ₹" path={`flights.${i}.adult`} money /> : <PersonPrices path={`flights.${i}`} label="Fare / person ₹" />}
            <Remove kind="flights" index={i} name={`flight ${i + 1}`} />
          </div>
        ))}
        {!draft.flights.length && <p className="v16-hint">No flights on this trip.</p>}
      </div>
      <Total label={domestic ? 'Total cost per person' : 'Adult fare per person'}>{rupees(typed)}</Total>
      {!domestic && people && <p className="v16-hint">With the service fee: {people.map(p => `${p.who} ${rupees(p.flights)}`).join(' · ')}. Group {rupees(workings?.flights)}.</p>}
      <p className="v16-hint">Enter a through fare once. Leave connecting legs blank. Flight fares are dynamic in nature and are subject to availability at the time of confirmation.</p>
      <details className="v16-more-cost">
        <summary>Flight numbers, PNR &amp; service fee</summary>
        <div className="v16-line">
          {draft.flights.map((f, i) => (
            <React.Fragment key={f.id}>
              <Entry label={`Flight ${i + 1} number`} path={`flights.${i}.flight_no`} />
              <Entry label={`Flight ${i + 1} PNR`} path={`flights.${i}.pnr`} />
            </React.Fragment>
          ))}
          <Entry label="Air service fee, whole group ₹" path="airfare_fee" money />
        </div>
      </details>
    </Section>
  );
}
