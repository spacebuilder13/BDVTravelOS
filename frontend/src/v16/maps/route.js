export const MODES = { flight: 'Flight', train: 'Train', bus: 'Bus', car: 'Car', ferry: 'Ferry', transfer: 'Transfer' };

const hasPoint = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0);

/**
 * The start of the trip and its places in saved order, each with the transport that reaches it.
 * Older trips keep stops. Trips made in today's Trip Planner keep components, and those with a location make the route.
 */
export function pointsOf({ stops, legs, ...trip }, components = []) {
  const list = stops.length
    ? stops.map(s => ({ id: s.id, name: s.place_name, country: s.country, lat: s.lat, lng: s.lng, nights: s.nights }))
    : components.filter(c => c.latitude != null && c.longitude != null)
      .map(c => ({ id: c.id, name: c.title, lat: c.latitude, lng: c.longitude, nights: c.type === 'stay' ? c.nights : null }));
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
