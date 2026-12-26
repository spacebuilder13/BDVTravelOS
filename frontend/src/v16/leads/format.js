import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

const toDate = (value) => {
  const d = value ? parseISO(value) : null;
  return d && isValid(d) ? d : null;
};

export const shortDate = (value) => {
  const d = toDate(value);
  return d ? format(d, 'dd MMM yy') : '—';
};

export const dateTime = (value) => {
  const d = toDate(value);
  return d ? format(d, 'dd MMM yy, h:mm a') : '—';
};

/** The value a datetime-local input needs, in the reader's own time. */
export const inputDateTime = (value) => {
  const d = toDate(value);
  return d ? format(d, "yyyy-MM-dd'T'HH:mm") : '';
};

export const monthKey = (value) => {
  const d = toDate(value);
  return d ? format(d, 'yyyy-MM') : '';
};
export const monthName = (key) => format(parseISO(`${key}-01`), 'MMM yyyy');

const CLOSED = ['Converted', 'Lost'];
export const isOpen = (lead) => !CLOSED.includes(lead.pipeline_stage);

/** "Today", "Tomorrow" or a date; overdue only while the lead is still open. */
export function followUp(lead) {
  const d = toDate(lead?.followup_at);
  if (!d) return { text: '—', overdue: false };
  const days = differenceInCalendarDays(d, new Date());
  const text = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[days] || format(d, 'dd MMM');
  return { text, overdue: days < 0 && isOpen(lead) };
}

export const nights = (lead) => {
  const from = toDate(lead.travel_date);
  const to = toDate(lead.return_date);
  const n = from && to ? differenceInCalendarDays(to, from) : 0;
  return n > 0 ? n : null;
};

export function party(lead) {
  const adults = Number(lead.pax_adults) || 0;
  const children = Number(lead.pax_children) || 0;
  return [
    adults && `${adults} adult${adults === 1 ? '' : 's'}`,
    children && `${children} child${children === 1 ? '' : 'ren'}`,
  ].filter(Boolean).join(' · ') || '—';
}

export const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const firstWord = (name) => (name || '').trim().split(/\s+/)[0] || '';
export const advisorOf = (lead) => lead?.assigned_to_name || lead?.assigned_to || '';

/** Show only the last few characters of a phone or passport number. */
export const masked = (value, shown = 4) => {
  const text = String(value || '').trim();
  return text ? `•••• ${text.length > shown ? text.slice(-shown) : ''}`.trim() : '—';
};

/** Digits WhatsApp accepts, or '' when the number can't be used. Ten digits are read as Indian. */
export function whatsappNumber(phone) {
  const text = String(phone || '').trim();
  let digits = text.replace(/\D/g, '');
  if (!text.startsWith('+')) {
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (digits.length === 10) digits = `91${digits}`;
  }
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : '';
}

/** One CSV cell. A leading = + - or @ would run as a formula in Excel. */
export const csvCell = (value) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};
