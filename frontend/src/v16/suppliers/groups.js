// Each group shows links saved under its category names. New links use the group's id.
export const GROUPS = [
  { id: 'Flights', name: 'Flights', holds: ['Flights', 'GDS', 'Search'] },
  { id: 'Hotels', name: 'Hotels', holds: ['Hotels'] },
  { id: 'Rail', name: 'Trains & buses', holds: ['Rail', 'Bus'] },
  { id: 'Visa', name: 'Visa & documents', holds: ['Visa'] },
  { id: 'Tours', name: 'Tours', holds: ['Tours'] },
  { id: 'Insurance', name: 'Insurance', holds: ['Insurance'] },
  { id: 'General', name: 'Other', holds: ['General'] },
];
export const groupOf = (link) => GROUPS.find(g => g.holds.includes(link.category)) || GROUPS[GROUPS.length - 1];

export const SUGGESTIONS = [
  { label: 'Amadeus', url: 'https://amadeus.com', category: 'Flights' },
  { label: 'Galileo', url: 'https://travelport.com', category: 'Flights' },
  { label: 'Google Flights', url: 'https://flights.google.com', category: 'Flights' },
  { label: 'Skyscanner', url: 'https://skyscanner.com', category: 'Flights' },
  { label: 'Booking.com', url: 'https://booking.com', category: 'Hotels' },
  { label: 'MakeMyTrip B2B', url: 'https://b2b.makemytrip.com', category: 'Hotels' },
  { label: 'IRCTC', url: 'https://irctc.co.in', category: 'Rail' },
  { label: 'redBus', url: 'https://redbus.in', category: 'Rail' },
  { label: 'VFS Global', url: 'https://vfsglobal.com', category: 'Visa' },
  { label: 'BLS International', url: 'https://blsinternational.com', category: 'Visa' },
  { label: 'Viator', url: 'https://viator.com', category: 'Tours' },
  { label: 'GetYourGuide', url: 'https://getyourguide.com', category: 'Tours' },
];

/** A full web address, or '' when the text isn't one. Only http and https may become links. */
export function webAddress(text) {
  const typed = String(text || '').trim();
  if (!typed) return '';
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/:]+:\d/.test(typed) ? typed : `https://${typed}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}
export const siteName = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url || ''; } };
