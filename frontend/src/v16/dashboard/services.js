import { Car, CircleCheck, FileCheck, MapPin, Phone, Plane, BookUser } from 'lucide-react';

/** The kinds of item the agenda can hold, in the order their icons appear. */
export const SERVICES = [
  { id: 'Flight', icon: Plane, tone: 'blue' },
  { id: 'Visa', icon: FileCheck, tone: 'violet' },
  { id: 'Passport', icon: BookUser, tone: 'aqua' },
  { id: 'Transport', icon: Car, tone: 'gold' },
  { id: 'Tour', icon: MapPin, tone: 'green' },
  { id: 'Enquiry', icon: Phone, tone: 'red' },
  { id: 'Task', icon: CircleCheck, tone: 'gray' },
];

export const tally = (items) => ({
  total: items.length,
  urgent: items.filter(i => i.urgent).length,
  departures: items.filter(i => i.service === 'Flight').length,
  services: SERVICES.map(s => ({ ...s, count: items.filter(i => i.service === s.id).length })).filter(s => s.count),
});

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
