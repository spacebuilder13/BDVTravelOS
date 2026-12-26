import { AlertCircle, Building2, Car, Compass, Plane, PlaneTakeoff, Route, Ship, Star, UtensilsCrossed } from 'lucide-react';

export const KINDS = [
  { key: 'DEPARTURE', name: 'Departure', icon: PlaneTakeoff, tone: 'blue' },
  { key: 'FLIGHT', name: 'Flight', icon: Plane, tone: 'blue' },
  { key: 'TRANSFER', name: 'Transfer', icon: Car, tone: 'violet' },
  { key: 'FERRY', name: 'Ferry', icon: Ship, tone: 'blue' },
  { key: 'WALK', name: 'Walk or drive', icon: Route, tone: 'violet' },
  { key: 'HOTEL', name: 'Hotel', icon: Building2, tone: 'green' },
  { key: 'EATERIES', name: 'Food', icon: UtensilsCrossed, tone: 'gold' },
  { key: 'EXCURSION', name: 'Excursion', icon: Compass, tone: 'green' },
  { key: 'MUST_TRY', name: 'Must try, buy or remember', icon: Star, tone: 'gold' },
  { key: 'INFO', name: 'Note or alert', icon: AlertCircle, tone: 'red' },
];
export const kindOf = (key) => KINDS.find(k => k.key === key) || KINDS[KINDS.length - 1];
export const BLOCK_STATUS = {
  booked: ['Booked', 'green'], included: ['Included', 'blue'], suggested: ['Suggested', 'gold'], optional: ['Optional', 'gray'],
};
export const STATUS = { draft: ['Draft', 'gold'], final: ['Final', 'green'], shared: ['Shared', 'blue'] };

export const newId = () => crypto.randomUUID();
export const emptyDay = (n) => ({ day_number: n, date: '', day_label: '', blocks: [] });
export const travellers = (i) => `${i.pax_adults} adult${i.pax_adults === 1 ? '' : 's'}${i.pax_children ? `, ${i.pax_children} child${i.pax_children === 1 ? '' : 'ren'}` : ''}`;
export const dates = (i) => [i.start_date, i.end_date].filter(Boolean).join(' to ');

/** What the client's PDF shows: only booked and included items. Suggestions and optional items stay with the team. */
export function confirmedOnly(itinerary) {
  const sure = (b) => b.status === 'booked' || b.status === 'included';
  const all = itinerary.days.flatMap(d => d.blocks);
  const days = itinerary.days.map(d => ({ ...d, blocks: d.blocks.filter(sure) })).filter(d => d.blocks.length || d.date);
  return { trip: { ...itinerary, days: days.map((d, i) => ({ ...d, day_number: i + 1 })) }, kept: all.filter(sure).length, left: all.length - all.filter(sure).length };
}

/** The fields the server stores for an itinerary. */
export const toSave = (i) => ({
  title: i.title, client_id: i.client_id, client_name: i.client_name, enquiry_id: i.enquiry_id, destination: i.destination,
  start_date: i.start_date, end_date: i.end_date, pax_adults: i.pax_adults || 2, pax_children: i.pax_children || 0,
  meal_preference: i.meal_preference, status: i.status || 'draft', days: i.days || [],
});

/** Puts what Compass AI built into the open itinerary. Anything it left empty keeps its value. */
export function applyBuilt(itinerary, built) {
  const next = { ...itinerary };
  for (const key of ['title', 'client_name', 'destination', 'start_date', 'end_date', 'pax_adults', 'meal_preference']) if (built[key]) next[key] = built[key];
  if (built.pax_children != null) next.pax_children = built.pax_children;
  if (built.days?.length) {
    next.days = built.days.map((d, i) => ({
      day_number: d.day_number ?? i + 1, date: d.date ?? '', day_label: d.day_label ?? `Day ${i + 1}`,
      blocks: (d.blocks || []).map(b => ({ ...b, id: b.id || newId() })),
    }));
  }
  return next;
}
