export const MODES = { flight: 'Flight', train: 'Train', bus: 'Bus', car: 'Car', ferry: 'Ferry', transfer: 'Transfer' };

const hasPoint = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0);

/** The start of the trip and its stops in saved order, each with the transport that reaches it. */
export function pointsOf({ stops, legs, ...trip }) {
  const list = stops.map(s => ({ id: s.id, name: s.place_name, country: s.country, lat: s.lat, lng: s.lng, nights: s.nights }));
  if (trip.origin_name) {
    list.unshift({ id: 'origin', name: trip.origin_name, country: trip.origin_country, lat: trip.origin_lat, lng: trip.origin_lng, start: true });
  }
  return list.map((p, i) => {
    const leg = i > 0 && legs.find(l => l.from_stop_id === list[i - 1].id && l.to_stop_id === p.id);
    return { ...p, mode: leg ? MODES[leg.mode] || leg.mode : '' };
  });
}

/** Saved coordinates are used where there are any, so a place name can't be mistaken for another. */
export const directionsUrl = (points) => `https://www.google.com/maps/dir/${points
  .map(p => encodeURIComponent(hasPoint(p) ? `${p.lat},${p.lng}` : [p.name, p.country].filter(Boolean).join(', '))).join('/')}`;
