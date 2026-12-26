import { addDays, addMonths, endOfMonth, endOfWeek, format, getDaysInMonth, isValid, parseISO, setDate, startOfMonth, startOfWeek } from 'date-fns';

// Days are plain YYYY-MM-DD text, so the reader's own timezone never moves them.
const MONDAY = { weekStartsOn: 1 };
const iso = (d) => format(d, 'yyyy-MM-dd');

export const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text || '') && isValid(parseISO(text));
export const show = (day, pattern) => format(parseISO(day), pattern);
export const move = (day, count) => iso(addDays(parseISO(day), count));

/** The same day of another month, or its last day when that month is shorter. */
export function inMonth(day, monthsAway) {
  const month = addMonths(startOfMonth(parseISO(day)), monthsAway);
  return iso(setDate(month, Math.min(parseISO(day).getDate(), getDaysInMonth(month))));
}

const between = (from, to) => {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(iso(d));
  return days;
};
export const weekOf = (day) => between(startOfWeek(parseISO(day), MONDAY), endOfWeek(parseISO(day), MONDAY));
export const monthGrid = (day) => between(
  startOfWeek(startOfMonth(parseISO(day)), MONDAY), endOfWeek(endOfMonth(parseISO(day)), MONDAY),
);

/** Today in India, whatever the computer is set to. */
export const indiaToday = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
