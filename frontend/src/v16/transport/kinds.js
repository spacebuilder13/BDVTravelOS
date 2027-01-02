import { Bus, Car, Plane, Ship, TrainFront } from 'lucide-react';

/** The kinds of transport, as saved in a booking's transport_type. */
export const KINDS = [
  { id: 'flight', name: 'Flights', one: 'Flight', icon: Plane, tone: 'violet' },
  { id: 'train', name: 'Trains', one: 'Train', icon: TrainFront, tone: 'aqua' },
  { id: 'bus', name: 'Buses', one: 'Bus', icon: Bus, tone: 'gold' },
  { id: 'ferry', name: 'Ferries', one: 'Ferry', icon: Ship, tone: 'green' },
  { id: 'taxi', name: 'Taxis & transfers', one: 'Taxi or transfer', icon: Car, tone: 'red' },
];
export const kindOf = (booking) => KINDS.find(k => k.id === String(booking.transport_type || '').toLowerCase()) || KINDS[4];
export const STATUS_TONES = { Confirmed: 'green', Pending: 'gold', Cancelled: 'red' };
