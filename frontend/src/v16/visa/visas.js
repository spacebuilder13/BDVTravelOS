import { indiaToday, isDay } from '../dashboard/days';

export const VISA_TYPES = ['Tourist', 'Business', 'Student', 'Work', 'Transit', 'Schengen', 'E-Visa', 'On Arrival', 'Other'];
export const STATUS_TONES = { 'In Progress': 'gold', Submitted: 'violet', Approved: 'green', Rejected: 'red', Cancelled: 'gray' };
export const DOC_STATUSES = [
  { id: 'pending', name: 'Pending' },
  { id: 'uploaded', name: 'Received' },
  { id: 'verified', name: 'Verified' },
];

const day = (value) => String(value || '').slice(0, 10);
const isMissing = (doc) => !doc.status || doc.status === 'pending';

export const isActive = (visa) => visa.status === 'In Progress';
export const pendingOf = (applicant) => (applicant.checklist || []).filter(isMissing);

/** How many documents are in, across everyone on the application. */
export function documentsOf(visa) {
  const all = (visa.applicants || []).flatMap(a => a.checklist || []);
  const pending = all.filter(isMissing).length;
  return { total: all.length, received: all.length - pending, pending };
}

/** Applications with an appointment: what is still to come first, then past ones, latest first. */
export function appointmentsOf(visas) {
  const today = indiaToday();
  const all = visas.filter(v => isDay(day(v.appointment_date))).map(visa => ({ visa, day: day(visa.appointment_date) }));
  return [
    ...all.filter(a => a.day >= today).sort((a, b) => a.day.localeCompare(b.day)),
    ...all.filter(a => a.day < today).sort((a, b) => b.day.localeCompare(a.day)),
  ].map(a => ({ ...a, past: a.day < today, today: a.day === today }));
}

export const visaAlerts = (alerts) => alerts.filter(a => a.linked_entity_type === 'visa');
export const matches = (query, values) => !query || values.some(v => v?.toLowerCase().includes(query));
