import { addDays, format, parseISO } from 'date-fns';
import { cleanHtml } from './cleanHtml';
import { DMC_AREAS, nightsOf } from './draft';

const day = (value) => (nightsOf(value, value) === 0 ? format(parseISO(value), 'd MMM yyyy') : '');
const inr = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const land = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupees = (n) => `₹${inr.format(n).replace(/\.00$/, '')}`;
const typed = (value) => { const text = String(value).replace(/[,\s₹]/g, ''); return text ? Number(text) : null; };
const NAMES = { adult: 'Adult', child: 'Child', infant: 'Infant' };
const count = (n, one, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : '');

export const tripDays = ({ start, end }) => Math.min(60, Math.max(0, (nightsOf(start, end) ?? -1) + 1));

/** Itemised land rows belong to the quote only while the sheet is priced from them. */
const usesDmc = (d) => d.kind === 'international' && d.source === 'dmc';

function flightsOf(d, client) {
  const flights = d.flights.filter(f => f.from || f.to || f.airline || f.adult);
  if (!flights.length) return null;
  const who = d.kind === 'domestic' ? [['adult']] : client?.per_person.map(p => [p.who]) || [];
  let through = false;
  const rows = flights.map((f) => {
    const fares = who.map(([key]) => [key, typed(f[key]) ?? typed(f.adult)]).filter(([, fare]) => fare);
    const fare = !client ? 'Pending' : fares.length ? fares.map(([key, n]) => (who.length > 1 ? `${NAMES[key]} ${rupees(n)}` : rupees(n))).join('\n') : through ? 'Included' : '—';
    through = through || fares.length > 0;
    return [day(f.date), f.from, f.dep_time, f.to, f.arr_time, [f.airline, f.flight_no].filter(Boolean).join(' '), f.baggage, f.flight_class, fare];
  });
  return { rows, total: client ? rupees(client.flights) : 'Pending', fee: client && typed(d.airfare_fee) ? rupees(typed(d.airfare_fee)) : '' };
}

/** Amounts in the trip's currency, in whole cents, so the printed lines add up to the printed total. */
function perPerson(client, currency, roe) {
  const cents = (n) => Math.round((n / roe) * 100 + 1e-8);
  const show = (n) => land.format(n / 100);
  const people = client.per_person;
  const parts = [['Flights', 'flights'], ['Visa & insurance', 'documents'], ['Land package incl. GST', 'land'], ['TCS', 'tcs']].filter(([, key]) => people.some(p => p[key]));
  const sums = people.map(p => parts.reduce((sum, [, key]) => sum + cents(p[key]), 0));
  const rows = parts.map(([name, key]) => ({ name, cells: people.map(p => show(cents(p[key]))) }));
  if (people.some((p, i) => sums[i] !== cents(p.total))) rows.push({ name: 'Currency rounding', cells: people.map((p, i) => show(cents(p.total) - sums[i])) });
  rows.push({ name: 'Total per person', cells: people.map(p => show(cents(p.total))), strong: true });
  rows.push({ name: 'No. of pax', cells: people.map(p => String(p.qty)) });
  rows.push({ name: 'Total amount', cells: people.map(p => show(cents(p.total) * p.qty)), strong: true });
  const rest = cents(client.total) - cents(client.extras) - people.reduce((sum, p) => sum + cents(p.total) * p.qty, 0);
  return {
    heads: [`Price per person · ${currency}`, ...people.map(p => NAMES[p.who])], rows,
    after: [client.extras ? ['Supplementary costs', `${currency} ${show(cents(client.extras))}`] : null, rest ? ['Rounding', `${currency} ${show(rest)}`] : null].filter(Boolean),
    total: `${currency} ${show(cents(client.total))}`,
    note: currency === 'INR' ? '' : `1 ${currency} = ₹${roe.toFixed(4)} · INR equivalent ₹${inr.format(client.total)}`,
  };
}

/**
 * Everything the client sees, and nothing else. Each field is picked by name, so supplier names, purchase prices,
 * markup, margin, PNRs and the enquiry's own notes can't reach the preview or the PDF.
 * `client` is the `client` part of the price, or null while the sheet has anything left to fix.
 */
export function quoteFrom(d, client, roe) {
  const dmc = usesDmc(d);
  const domestic = d.kind === 'domestic';
  const { adults, children_with_bed: withBed, children_without_bed: withoutBed, infants } = d.pax;
  const children = (Number(withBed) || 0) + (domestic ? Number(withoutBed) || 0 : 0);
  const pax = (Number(adults) || 0) + children + (Number(infants) || 0);
  const lines = (text) => text.split('\n').map(x => x.trim()).filter(Boolean);
  const stays = domestic
    ? d.hotels.map(h => [h.city, h.name, day(h.check_in), day(h.check_out), nightsOf(h.check_in, h.check_out), h.room, h.meal])
    : dmc ? [] : d.stays.map(h => [h.city, h.name, day(h.from), day(h.to), nightsOf(h.from, h.to), h.room, h.meal]);
  const vehicle = (v) => [v.label, v.from && v.to && `${day(v.from)} – ${day(v.to)}`].filter(Boolean).join(' · ');
  const services = domestic ? [...d.tours.map(t => t.label), ...d.vehicles.filter(v => v.label).map(vehicle)]
    : dmc ? [] : [...d.activities.map(a => a.label), ...d.rides.map(r => r.label)];
  const currency = d.currency.trim().toUpperCase();
  let price = null;
  if (client && domestic) {
    price = { heads: ['Particulars', 'Unit price', 'Quantity', 'Amount'], rows: client.lines.map(l => ({ name: l.label, cells: [rupees(l.unit_price), String(l.qty), rupees(l.amount)] })), after: [], total: `₹${inr.format(client.total)}`, note: '' };
  } else if (client && roe) price = perPerson(client, currency, roe);
  return {
    reference: d.quote.reference.trim(), name: d.trip.client_name, destination: d.trip.destination,
    dates: [day(d.trip.start), day(d.trip.end)].filter(Boolean).join(' – '),
    travellers: `${pax} pax · ${[count(Number(adults) || 0, 'adult'), count(children, 'child', 'children'), count(Number(infants) || 0, 'infant')].filter(Boolean).join(' · ')}`,
    pax, remarks: d.quote.remarks.trim(),
    flights: flightsOf(d, client),
    stays: stays.filter(row => row[0] || row[1]),
    areas: dmc ? DMC_AREAS.map(([key, title]) => ({ title, html: cleanHtml(d.dmc.copy[key]) })).filter(a => a.html.trim()) : [],
    plan: dmc ? [] : d.plan.slice(0, tripDays(d.trip)).map((p, i) => ({ day: i + 1, date: format(addDays(parseISO(d.trip.start), i), 'd MMM yyyy'), city: p.city.trim(), text: p.text.trim() })).filter(p => p.city || p.text),
    extras: d.extras.filter(x => x.label.trim()).map(x => [x.label.trim(), x.qty, client ? rupees(typed(x.price)) : 'Pending', client ? rupees(typed(x.price) * typed(x.qty)) : 'Pending']),
    inclusions: [...lines(d.quote.inclusions), ...services.map(s => s.trim()).filter(Boolean)], exclusions: lines(d.quote.exclusions),
    price,
    childPolicy: d.quote.child_policy.trim() || (children ? 'Child policy pending confirmation.' : 'No children in this enquiry.'),
    terms: d.quote.terms.trim(), valid: day(d.quote.valid),
  };
}
