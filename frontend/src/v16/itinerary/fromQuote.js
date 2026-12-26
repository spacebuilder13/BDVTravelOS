import { addDays, format, isValid, parse, parseISO } from 'date-fns';
import { emptyDay } from './blocks';

const DAY = 'd MMMM yyyy';
const OWN = 'q-'; // ids of blocks that came from a quote start with this
export const UNDATED = 'Dates to confirm';

const isoDate = (value) => {
  const d = value ? parseISO(String(value).slice(0, 10)) : null;
  return d && isValid(d) ? d : null;
};
export const dayDate = (value) => { const d = isoDate(value); return d ? format(d, DAY) : ''; };
const textDate = (value) => {
  const d = value ? parse(value, DAY, new Date()) : null;
  return d && isValid(d) ? d.getTime() : null;
};
const filled = (values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));
const stop = (s) => [s.city, s.duration, [s.airline, s.flight_no].filter(Boolean).join(' '), [s.arr_time, s.dep_time].filter(Boolean).join(' to ')].filter(Boolean).join(', ');

/**
 * One cost row as itinerary items. Each field is picked by name, so a fare, rate, tax, markup or total can never come along.
 * Rows a client has accepted are "included"; staff mark them "booked" themselves.
 */
function toBlocks(row, index) {
  const item = { ...row, id: row.id || `row${index}` };
  const make = (block_type, data, { date, time = '', id = item.id } = {}) => ({ date: dayDate(date), block: { id: OWN + id, block_type, status: 'included', time: time || '', order: 0, data: filled(data) } });
  switch (item.category) {
    case 'Flights':
      return [make('FLIGHT', {
        airline: item.airline, flight_no: item.flight_no, from_airport: item.from_location, to_airport: item.to_location,
        dep_time: item.dep_time, arr_time: item.arr_time, dep_date: dayDate(item.flight_date), pnr: item.pnr, flight_class: item.flight_class,
        stopover: (item.stopovers || []).map(stop).filter(Boolean).join('; '), notes: item.description,
      }, { date: item.flight_date, time: item.dep_time })];
    case 'Hotels':
      return [make('HOTEL', {
        hotel_name: item.hotel_name || item.title, city: item.city, check_in_date: dayDate(item.check_in), check_out_date: dayDate(item.check_out),
        nights: item.nights || '', no_of_rooms: item.no_of_rooms, room_type: item.room_type, meal_plan: item.meal_plan, notes: item.description,
      }, { date: item.check_in })];
    case 'Transfers':
      return [make('TRANSFER', { vehicle: item.title, notes: item.description }, { date: item.flight_date })];
    case 'Sightseeing':
      return [make('EXCURSION', { name: item.title, description: item.description }, { date: item.flight_date })];
    case 'Package': {
      const parts = (item.package_items || []).filter(p => p.name);
      if (!parts.length) return [make('INFO', { title: item.title, content: item.description })];
      return parts.map((p, i) => {
        const type = { Hotel: 'HOTEL', Flight: 'FLIGHT', Transfer: 'TRANSFER', Activity: 'EXCURSION', Meal: 'EATERIES' }[p.item_type] || 'INFO';
        const name = { HOTEL: 'hotel_name', FLIGHT: 'airline', TRANSFER: 'vehicle', EXCURSION: 'name', EATERIES: 'restaurant_name', INFO: 'title' }[type];
        return make(type, { [name]: p.name }, { id: `${item.id}-${p.id || i}` });
      });
    }
    default: // visa, insurance and other services belong to the whole trip
      return [{ ...make('INFO', { title: [item.category === 'Visa Fees' && 'Visa', item.title].filter(Boolean).join(': ') || item.category, content: item.description }), wholeTrip: true }];
  }
}

/** The trip details a quote holds, in the words the itinerary uses. */
export const tripFrom = (q) => ({
  client_id: q.client_id || '', client_name: q.client_name || '', enquiry_id: q.enquiry_id || '', destination: q.destination || '',
  start_date: dayDate(q.travel_date), end_date: dayDate(q.return_date),
  pax_adults: q.pax_adults || 1, pax_children: (q.pax_children || 0) + (q.pax_infant || 0),
});

/**
 * Puts a quote's rows on their days. Filling again updates what came from the quote and drops rows it no longer has.
 * Items, day names, photos and extra details that staff added stay. Returns the days and how many rows have no date.
 */
export function daysFrom(quote, days = []) {
  const old = new Map();
  days.forEach((d, i) => d.blocks.forEach(b => { if (b.id?.startsWith(OWN)) old.set(b.id, { block: b, at: i }); }));
  const next = days.map(d => ({ ...d, blocks: d.blocks.filter(b => !b.id?.startsWith(OWN)) }));
  const onDate = new Map(next.filter(d => textDate(d.date)).map(d => [textDate(d.date), d]));
  const dayOf = (date) => {
    const key = textDate(date);
    if (!onDate.has(key)) { const day = { ...emptyDay(0), date }; onDate.set(key, day); next.push(day); }
    return onDate.get(key);
  };
  const start = isoDate(quote.travel_date);
  const end = isoDate(quote.return_date) || start;
  const inTrip = new Set();
  for (let d = start, n = 0; start && d <= end && n < 60; d = addDays(d, 1), n += 1) inTrip.add(dayOf(format(d, DAY)));

  let undated = 0;
  const loose = [];
  const whole = [];
  for (const { date, block, wholeTrip } of (quote.items || []).flatMap(toBlocks)) {
    const before = old.get(block.id);
    const now = before && before.block.block_type === block.block_type
      ? { ...before.block, time: block.time || before.block.time, data: { ...before.block.data, ...block.data } } : block;
    if (date) dayOf(date).blocks.push(now);
    else if (before) next[before.at].blocks.push(now); // staff may have moved it to its day
    else if (wholeTrip) whole.push(now);
    else { loose.push(now); undated += 1; }
  }
  const dated = [...onDate.entries()].sort((a, b) => a[0] - b[0]).map(([, d]) => d);
  const used = (d) => inTrip.has(d) || d.blocks.length || (d.day_label && d.day_label !== UNDATED);
  const all = [...dated, ...next.filter(d => !dated.includes(d))].filter(used);
  if (loose.length) {
    const held = all.find(d => d.day_label === UNDATED);
    if (held) held.blocks.push(...loose); else all.push({ ...emptyDay(0), day_label: UNDATED, blocks: loose });
  }
  if (!all.length) all.push(emptyDay(1));
  all[0].blocks.push(...whole);
  return {
    undated,
    days: all.map((d, i) => ({
      ...d, day_number: i + 1,
      blocks: [...d.blocks].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')).map((b, order) => ({ ...b, order })),
    })),
  };
}
