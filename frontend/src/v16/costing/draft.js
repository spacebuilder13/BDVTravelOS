import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { cleanHtml } from './cleanHtml';

/** Every value a person types is kept as text, so an empty box (use the adult price) stays different from 0 (free). */
export const OCCUPANCY = [
  ['double_room', 'Room · 2 people'], ['extra_adult', 'Extra adult'], ['child_with_bed', 'Child with bed'], ['child_without_bed', 'Child without bed'],
];
export const GST_METHODS = [
  ['gst_5', '5% GST', '5% on the sale, after supplier tax, charges and discount.'],
  ['gst_18', '18% GST', '18% on the sale. The hotel’s own 18% GST is claimed back.'],
  ['gst_18_on_charges', '18% GST on OC', '18% of our charges before discount.'],
];
export const DMC_AREAS = [['hotels', 'Hotels & accommodation'], ['package', 'Package details'], ['plan', 'Travel plan'], ['extra', 'Additional information']];

const rate = () => ({ basis: 'per_night', rate: '', supplier_tax: '5', charges: '', discount: '' });
const ROWS = {
  flights: () => ({ date: '', from: '', dep_time: '', to: '', arr_time: '', airline: '', baggage: '', flight_class: 'Economy', adult: '', child: '', infant: '', flight_no: '', pnr: '' }),
  visas: () => ({ label: '', adult: '', child: '', infant: '' }),
  policies: () => ({ label: '', adult: '', child: '', infant: '' }),
  vehicles: () => ({ supplier: '', label: '', from: '', to: '', cost: '', purchase_gst: '5', markup: '', sale_gst: '5' }),
  hotels: () => ({ supplier: '', city: '', name: '', check_in: '', check_out: '', room: '', meal: '', ...Object.fromEntries(OCCUPANCY.map(([key]) => [key, rate()])) }),
  tours: () => ({ label: '', basis: 'trip', cost: '', markup: '', gst: '5' }),
  stays: () => ({ city: '', name: '', from: '', to: '', room: '', meal: '', adult: '', child: '', infant: '' }),
  activities: () => ({ label: '', adult: '', child: '', infant: '' }),
  rides: () => ({ label: '', adult: '', child: '', infant: '' }),
  extras: () => ({ label: '', qty: '1', price: '', cost: '' }),
  plan: () => ({ city: '', text: '' }),
};
export const newRow = (kind) => ({ id: crypto.randomUUID(), ...ROWS[kind]() });

export function newDraft(kind = 'international', trip = {}) {
  return {
    kind,
    trip: { enquiry_id: '', client_id: '', client_name: '', destination: '', start: '', end: '', notes: '', ...trip },
    pax: { adults: '2', children_with_bed: '0', children_without_bed: '0', infants: '0' },
    airfare_fee: '',
    flights: [newRow('flights')], visas: [], policies: [],
    // domestic
    rooms: '1', gst_method: 'gst_18_on_charges', transport_split: 'adults', vehicles: [], hotels: [], tours: [],
    // international
    source: 'itemised', currency: 'USD', roe: '', roe_adjustment: '0', roe_date: '', stays: [], activities: [], rides: [],
    dmc: { name: '', amount: '', basis: 'person', copy: Object.fromEntries(DMC_AREAS.map(([key]) => [key, ''])) },
    charges: { adult: '', child: '', infant: '' }, charges_basis: 'person', charges_in: 'land', gst: '5', tcs: '2',
    // what the client reads
    extras: [], plan: [],
    quote: { reference: '', valid: '', remarks: '', inclusions: '', exclusions: '', child_policy: '', terms: '' },
  };
}

const day = (value) => { const d = value ? parseISO(value) : null; return d && isValid(d) ? d : null; };
const iso = (value) => (day(value) ? format(day(value), 'yyyy-MM-dd') : '');
export const nightsOf = (from, to) => { const [a, b] = [day(from), day(to)]; return a && b ? differenceInCalendarDays(b, a) : null; };
export const plusNights = (from, n) => (day(from) && n > 0 && n <= 366 ? format(addDays(day(from), n), 'yyyy-MM-dd') : '');

export function draftFrom(kind, enquiry) {
  const draft = newDraft(kind, {
    enquiry_id: enquiry.id, client_id: enquiry.client_id || '', client_name: enquiry.client_name || '', destination: enquiry.destination || '',
    start: iso(enquiry.travel_date), end: iso(enquiry.return_date), notes: enquiry.notes || '',
  });
  const adults = Math.max(1, Number(enquiry.pax_adults) || 1);
  draft.pax = { ...draft.pax, adults: String(adults), children_with_bed: String(Number(enquiry.pax_children) || 0) };
  draft.rooms = String(Math.max(1, Math.floor(adults / 2)));
  if (kind === 'domestic') Object.assign(draft, { vehicles: [newRow('vehicles')], hotels: [{ ...newRow('hotels'), check_in: draft.trip.start }] });
  else Object.assign(draft, { visas: [newRow('visas')], policies: [newRow('policies')], stays: [{ ...newRow('stays'), from: draft.trip.start }], activities: [newRow('activities')], rides: [newRow('rides')] });
  return draft;
}

const FILE_KIND = 'bdv-travelos-costing';
export const toFile = (draft) => JSON.stringify({ file: FILE_KIND, version: 1, draft }, null, 1);

// Takes only the fields this page knows, as text, so an edited file can't bring anything else in.
function known(shape, given) {
  if (typeof shape === 'string') return ['string', 'number'].includes(typeof given) ? String(given) : shape;
  const from = given && typeof given === 'object' ? given : {};
  return Object.fromEntries(Object.entries(shape).map(([key, value]) => {
    if (Array.isArray(value)) return [key, (Array.isArray(from[key]) ? from[key] : []).slice(0, 100).map(r => ({ ...known(newRow(key), r), id: crypto.randomUUID() }))];
    return [key, known(value, from[key])];
  }));
}
export function fromFile(text) {
  const { file, draft } = JSON.parse(text);
  if (file !== FILE_KIND || !['domestic', 'international'].includes(draft?.kind)) throw new Error('Not a costing draft');
  const read = known(newDraft(draft.kind), draft);
  for (const key of Object.keys(read.dmc.copy)) read.dmc.copy[key] = cleanHtml(read.dmc.copy[key]);
  return read;
}

/** What POST /pricing/calculate needs, plus anything on the sheet that must be put right first. */
export function toRequest(d) {
  const problems = [];
  const say = (text) => { if (!problems.includes(text)) problems.push(text); };
  const number = (value, name, { below = false } = {}) => {
    const text = String(value).replace(/[,\s₹]/g, '');
    if (!text) return 0;
    if (!/^-?\d*\.?\d+$/.test(text)) { say(`${name}: “${value}” is not a number.`); return 0; }
    if (!below && Number(text) < 0) { say(`${name} can’t be less than zero.`); return 0; }
    return Number(text);
  };
  const percent = (value, name) => { const n = number(value, name); if (n > 100) say(`${name} can’t be more than 100.`); return Math.min(n, 100); };
  const whole = (value, name) => { const n = number(value, name); if (!Number.isInteger(n) || n > 1000) { say(`${name} must be a whole number.`); return 0; } return n; };
  const named = (row, kind, i) => row.label || row.name || `${kind} ${i + 1}`;
  const each = (row, name) => ({
    label: name, adult: number(row.adult, name),
    ...(row.child.trim() && { child: number(row.child, `${name}, child`) }), ...(row.infant.trim() && { infant: number(row.infant, `${name}, infant`) }),
  });
  const priced = (rows, kind) => rows.map((r, i) => each(r, named(r, kind, i))).filter(r => r.adult || r.child || r.infant);
  const stays = (rows, from, to) => {
    let last = null;
    rows.forEach((h, i) => {
      const name = named(h, 'Stay', i);
      const n = nightsOf(h[from], h[to]);
      if (n === null) say(`${name}: add both dates.`);
      else if (n < 1) say(`${name}: the end date must be after the start date.`);
      else {
        if (last && h[from] < last.end) say(`${name} overlaps ${last.name}.`);
        last = { end: h[to], name };
      }
    });
  };

  const adults = whole(d.pax.adults, 'Adults');
  if (adults < 1) say('Add at least one adult.');
  const domestic = d.kind === 'domestic';
  const flights = d.flights.map((f, i) => {
    const name = [f.from, f.to].filter(Boolean).join(' to ') || `Flight ${i + 1}`;
    return domestic ? { label: name, adult: number(f.adult, `${name} fare`) } : each(f, `${name} fare`);
  });
  const typed = flights.some(f => f.adult || f.child || f.infant);
  // Flights with their route filled in but no fare anywhere are unfinished, not free.
  const keepFlights = typed || d.flights.some(f => f.from || f.to || f.airline);
  const base = {
    kind: d.kind,
    travellers: {
      adults: Math.max(1, adults), children_with_bed: whole(d.pax.children_with_bed, 'Children'),
      children_without_bed: whole(d.pax.children_without_bed, 'Children without bed'), infants: whole(d.pax.infants, 'Infants'),
    },
    flights: keepFlights ? flights : [],
    airfare_fee: number(d.airfare_fee, 'Air service fee'),
    documents: [...priced(d.visas, 'Visa'), ...priced(d.policies, 'Insurance')],
    extras: d.extras.flatMap((x, i) => {
      if (!x.label.trim() && !x.price.trim() && !x.cost.trim()) return [];
      const name = named(x, 'Supplement', i);
      if (!x.label.trim()) say(`${name}: add a description.`);
      const row = { label: name, qty: whole(x.qty, `${name} quantity`), price: number(x.price, `${name} rate`), cost: number(x.cost, `${name} supplier cost`) };
      if (!row.qty) say(`${name}: the quantity must be at least 1.`);
      if (!row.price) say(`${name}: add the final rate.`);
      return row.qty && row.price ? [row] : [];
    }),
  };

  if (domestic) {
    stays(d.hotels, 'check_in', 'check_out');
    const cell = (r, name) => ({
      basis: r.basis, rate: r.basis === 'included' ? 0 : number(r.rate, `${name} rate`), supplier_tax: percent(r.supplier_tax, `${name} supplier tax`),
      charges: r.basis === 'included' ? 0 : number(r.charges, `${name} charges`), discount: r.basis === 'included' ? 0 : number(r.discount, `${name} discount`),
    });
    return {
      problems,
      request: {
        ...base, rooms: whole(d.rooms, 'Rooms'), gst_method: d.gst_method, transport_split: d.transport_split,
        vehicles: d.vehicles.map((v, i) => {
          const name = named(v, 'Vehicle', i);
          if (v.from && v.to && v.to < v.from) say(`${name}: the end date is before the start date.`);
          if (v.label && !number(v.cost, name)) say(`${name}: add the purchase price.`);
          return { label: name, cost: number(v.cost, name), purchase_gst: percent(v.purchase_gst, `${name} GST`), markup: number(v.markup, `${name} markup`), sale_gst: percent(v.sale_gst, `${name} sale GST`) };
        }),
        hotels: d.hotels.map((h, i) => {
          const name = named(h, 'Hotel', i);
          return { label: name, nights: Math.min(366, Math.max(1, nightsOf(h.check_in, h.check_out) || 1)), ...Object.fromEntries(OCCUPANCY.map(([key]) => [key, cell(h[key], name)])) };
        }),
        activities: d.tours.map((t, i) => {
          const name = named(t, 'Activity', i);
          return { label: name, basis: t.basis, cost: number(t.cost, name), markup: number(t.markup, `${name} markup`), gst: percent(t.gst, `${name} GST`) };
        }),
      },
    };
  }

  const currency = d.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) say('Use a three-letter currency code, such as USD.');
  const roe = number(d.roe, 'Your rate');
  if (currency !== 'INR' && roe && !d.roe_date) say('Add the date of your rate.');
  const dmc = d.source === 'dmc';
  if (!dmc) stays(d.stays, 'from', 'to');
  const amount = dmc ? number(d.dmc.amount, 'Agreed amount') : 0;
  if (dmc && !amount) say('Enter the agreed DMC amount.');
  return {
    problems,
    request: {
      ...base, currency: /^[A-Z]{3}$/.test(currency) ? currency : 'INR', ...(roe && { roe }), roe_adjustment: number(d.roe_adjustment, 'Rate adjustment', { below: true }),
      ...(dmc ? { ...(amount && { dmc: { amount, basis: d.dmc.basis } }) } : { stays: priced(d.stays, 'Stay'), services: [...priced(d.activities, 'Activity'), ...priced(d.rides, 'Transport')] }),
      charges: d.charges_basis === 'group' || dmc ? { adult: number(d.charges.adult, 'Our charges') } : each(d.charges, 'Our charges'),
      charges_basis: d.charges_basis, charges_in_inr: d.charges_in === 'inr', gst: percent(d.gst, 'GST on land'), tcs: percent(d.tcs, 'TCS'),
    },
  };
}
