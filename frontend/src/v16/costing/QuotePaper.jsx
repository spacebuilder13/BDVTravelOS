import React from 'react';

const ADDRESS = ['Address: Shop no 01 “Arpan” Complex,', 'Kalawad Road Rajkot, 360001', 'Tel: 0281-2450531, 2450177', 'yashdoshi@bluediamondvoyage.com', 'dollydoshi@bluediamondvoyage.com', 'https://www.bluediamondvoyage.com/'];
const Part = ({ title, children }) => <section className="v16-q-part"><h3>{title}</h3>{children}</section>;
const Grid = ({ heads, rows, foot }) => (
  <div className="v16-q-scroll">
    <table>
      <thead><tr>{heads.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i}>{cell || '—'}</td>)}</tr>)}{foot}</tbody>
    </table>
  </div>
);

/** The quotation as the client gets it. The preview and the PDF are both this same page. Give it only what `quoteFrom` returns. */
export default function QuotePaper({ quote: q, status }) {
  return (
    <article className="v16-quote" data-testid="v16-quote">
      <div className="v16-q-mark" style={{ backgroundImage: 'url(/assets/v16/quote-watermark.png)' }} aria-hidden="true" />
      <div className="v16-q-table">
        <div className="v16-q-letter"><div><div>
          <div className="v16-q-brand"><address>{ADDRESS.map(line => <span key={line}>{line}</span>)}</address><img src="/assets/v16/quote-logo.png" alt="Blue Diamond Voyage" /></div>
        </div></div></div>
        <div className="v16-q-body"><div>
          <div className="v16-q-head"><span>{['Travel proposal', q.reference].filter(Boolean).join(' · ')}</span><b>{status}</b></div>
          <Part title="Basic details">
            <dl className="v16-q-info">
              {[['Client', q.name], ['Destination', q.destination], ['Travel dates', q.dates], ['Travellers', q.travellers]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}
            </dl>
            {q.remarks && <p><b>Remarks</b> {q.remarks}</p>}
          </Part>
          {q.flights && (
            <Part title="Flights">
              <Grid heads={['Date', 'Departure', 'Time', 'Arrival', 'Time', 'Airline', 'Baggage', 'Class', 'Fare per person']} rows={q.flights.rows} />
              {q.flights.fee && <div className="v16-q-sum"><span>Service fee</span><b>{q.flights.fee}</b></div>}
              <div className="v16-q-sum"><span>Total for {q.pax} traveller{q.pax === 1 ? '' : 's'}</span><b>{q.flights.total}</b></div>
              <p className="note">Flight fares are dynamic in nature and are subject to availability at the time of confirmation.</p>
            </Part>
          )}
          {!!q.stays.length && <Part title="Hotels & accommodation"><Grid heads={['City', 'Hotel', 'Check-in', 'Check-out', 'Nights', 'Room type', 'Meal plan']} rows={q.stays} /></Part>}
          {/* The four DMC areas were cleaned by quoteFrom: no scripts, links, pictures or styles. */}
          {q.areas.map(a => <Part key={a.title} title={a.title}><div className="v16-q-copy" dangerouslySetInnerHTML={{ __html: a.html }} /></Part>)}
          {!!q.plan.length && (
            <Part title="Day-by-day itinerary">
              {q.plan.map(p => <div key={p.day} className="v16-q-day"><div><b>Day {p.day}</b><small>{p.date}</small></div><div><b>{p.city}</b><p>{p.text}</p></div></div>)}
            </Part>
          )}
          {!!q.extras.length && <Part title="Supplementary costs"><Grid heads={['Service', 'Quantity', 'Unit price', 'Amount']} rows={q.extras} /></Part>}
          {!!(q.inclusions.length || q.exclusions.length) && (
            <div className="v16-q-pair">
              {[['Inclusions', q.inclusions], ['Exclusions', q.exclusions]].map(([title, list]) => <Part key={title} title={title}>{list.length ? list.map((x, i) => <p key={i}>{x}</p>) : <p>—</p>}</Part>)}
            </div>
          )}
          <Part title="Package cost">
            {q.price ? (
              <>
                <Grid heads={q.price.heads} rows={[]} foot={q.price.rows.map((r, n) => <tr key={n} className={r.strong ? 'strong' : undefined}><td>{r.name}</td>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)} />
                {q.price.after.map(([k, v]) => <div key={k} className="v16-q-sum"><span>{k}</span><b>{v}</b></div>)}
                <div className="v16-q-grand"><span>Total package cost</span><b data-testid="v16-quote-total">{q.price.total}</b></div>
                {q.price.note && <p className="note">{q.price.note}</p>}
              </>
            ) : <p>Pricing pending review.</p>}
          </Part>
          <Part title="Child policy"><p>{q.childPolicy}</p></Part>
          {(q.terms || q.valid) && <Part title="Terms and conditions">{q.terms && <p>{q.terms}</p>}{q.valid && <p><b>Valid until {q.valid}</b></p>}</Part>}
        </div></div>
      </div>
    </article>
  );
}
