// What a block says, in words. The PDF and the page both use these.

export const getBlockTitle = (block) => {
  const d = block.data || {};
  switch (block.block_type) {
    case 'DEPARTURE': return [d.from_city, d.carrier, d.flight_no].filter(Boolean).join(' · ') || 'Departure';
    case 'FLIGHT':    return ([d.airline, d.flight_no].filter(Boolean).join(' ') +
      (d.from_airport && d.to_airport ? `  ·  ${d.from_airport.split(/[-–]/)[0].trim()} → ${d.to_airport.split(/[-–]/)[0].trim()}` : '')) || 'Flight';
    case 'TRANSFER':  return [d.vehicle, d.from_location && d.to_location ? `${d.from_location} → ${d.to_location}` : null].filter(Boolean).join('  ·  ') || 'Transfer';
    case 'FERRY':     return [d.operator, d.from_terminal && d.to_terminal ? `${d.from_terminal} → ${d.to_terminal}` : null].filter(Boolean).join('  ·  ') || 'Ferry';
    case 'WALK':      return [d.route_type, d.from_location && d.to_location ? `${d.from_location} → ${d.to_location}` : null].filter(Boolean).join('  ·  ') || 'Route';
    case 'HOTEL':     return d.hotel_name || 'Hotel';
    case 'EATERIES':  return d.restaurant_name || 'Eateries';
    case 'EXCURSION': return d.name || 'Excursion';
    case 'MUST_TRY':  return d.title || 'Must Try';
    case 'INFO':      return d.title || 'Note';
    default:          return block.block_type;
  }
};
export const getBlockDesc = (block) => {
  const d = block.data || {};
  return d.description || d.content || d.route_notes || '';
};
const pdfMapsUrl = (q) =>
  q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
const pdfDirUrl  = (from, to, mode) => {
  if (!from || !to) return null;
  const gm = ({ Walking:'walking', Driving:'driving', Cycling:'bicycling', Transit:'transit' })[mode] || 'walking';
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=${gm}`;
};
const pdfTelUrl  = (ph) => ph ? `tel:${String(ph).replace(/\s+/g, '')}` : null;


/** Returns array of {label, url} for clickable annotations at end of each block */
export const getBlockLinks = (block) => {
  const d = block.data || {};
  const L = [];
  switch (block.block_type) {
    case 'DEPARTURE':
      if (d.address)      L.push({ label: 'Airport on Maps',          url: pdfMapsUrl(d.address) });
      break;
    case 'HOTEL':
      if (d.address)      L.push({ label: 'Hotel on Maps',            url: pdfMapsUrl(d.address) });
      if (d.phone)        L.push({ label: `Call: ${d.phone}`,         url: pdfTelUrl(d.phone) });
      break;
    case 'TRANSFER':
      if (d.from_address) L.push({ label: 'Pick-up on Maps',          url: pdfMapsUrl(d.from_address) });
      if (d.to_address)   L.push({ label: 'Drop-off on Maps',         url: pdfMapsUrl(d.to_address) });
      if (d.driver_phone) L.push({ label: `Driver: ${d.driver_phone}`,url: pdfTelUrl(d.driver_phone) });
      break;
    case 'FERRY':
      if (d.phone)        L.push({ label: `Call: ${d.phone}`,         url: pdfTelUrl(d.phone) });
      break;
    case 'WALK':
      if (d.from_address && d.to_address)
        L.push({ label: 'Get Directions on Google Maps', url: pdfDirUrl(d.from_address, d.to_address, d.route_type) });
      else {
        if (d.from_address) L.push({ label: 'From on Maps',           url: pdfMapsUrl(d.from_address) });
        if (d.to_address)   L.push({ label: 'To on Maps',             url: pdfMapsUrl(d.to_address) });
      }
      break;
    case 'EXCURSION':
      if (d.address)      L.push({ label: 'Location on Maps',         url: pdfMapsUrl(d.address) });
      if (d.phone)        L.push({ label: `Call: ${d.phone}`,         url: pdfTelUrl(d.phone) });
      break;
    case 'EATERIES':
      if (d.address)      L.push({ label: 'Restaurant on Maps',       url: pdfMapsUrl(d.address) });
      if (d.phone)        L.push({ label: `Call: ${d.phone}`,         url: pdfTelUrl(d.phone) });
      break;
    case 'MUST_TRY':
      if (d.address)      L.push({ label: 'Location on Maps',         url: pdfMapsUrl(d.address) });
      break;
    default: break;
  }
  return L.filter(l => l.url);
};

export const getBlockDetails = (block) => {
  const d = block.data || {};
  switch (block.block_type) {
    case 'DEPARTURE': return [
      ['From / Airport', d.from_city], ['Terminal', d.terminal],
      ['Report Time', d.report_time], ['Carrier', d.carrier], ['Address', d.address],
    ];
    case 'FLIGHT': return [
      ['Airline / Flight No.', [d.airline, d.flight_no].filter(Boolean).join('  ')],
      ['Route', [d.from_airport, d.to_airport].filter(Boolean).join(' → ')],
      ['Departure / Arrival', [d.dep_time && `${d.dep_time}${d.dep_date ? ' ' + d.dep_date : ''}`, d.arr_time && `${d.arr_time}${d.arr_date ? ' ' + d.arr_date : ''}`].filter(Boolean).join('  →  ')],
      ['Duration / Stopover', [d.duration, d.stopover].filter(Boolean).join('  |  ')],
      ['Class / Baggage', [d.flight_class, d.baggage].filter(Boolean).join('  ·  ')],
      ['PNR / Booking Ref', d.pnr], ['Meal Preference', d.meal_pref],
      ['Dep. Terminal', d.terminal_dep], ['Arr. Terminal', d.terminal_arr],
    ];
    case 'HOTEL': return [
      ['Hotel Name', [d.hotel_name, d.star_rating ? `${d.star_rating} Star` : null].filter(Boolean).join('  ')],
      ['Location', [d.city, d.address].filter(Boolean).join(' · ')],
      ['Check-in', [d.check_in_date, d.check_in_time].filter(Boolean).join('  ')],
      ['Check-out', [d.check_out_date, d.check_out_time].filter(Boolean).join('  ')],
      ['Nights / Rooms', [d.nights && `${d.nights} night${d.nights != 1 ? 's' : ''}`, d.no_of_rooms && `${d.no_of_rooms} room${d.no_of_rooms != 1 ? 's' : ''}`].filter(Boolean).join('  ·  ')],
      ['Room Type', d.room_type], ['Meal Plan', d.meal_plan],
      ['Inclusions', d.inclusions], ['Special Requests', d.special_requests],
      ['Confirmation No.', d.conf_no], ['Hotel Phone', d.phone],
      ['City Tax', d.city_tax], ['Deposit', d.deposit],
    ];
    case 'TRANSFER': return [
      ['Vehicle / Type', d.vehicle],
      ['Pick-up', d.from_location || d.from_address],
      ['Drop-off', d.to_location || d.to_address],
      ['Departure Time', d.dep_time], ['Duration', d.duration],
      ['Driver Name', d.driver_name], ['Driver Phone', d.driver_phone],
      ['Confirmation', d.conf_no],
    ];
    case 'FERRY': return [
      ['Operator', d.operator],
      ['From Terminal', d.from_terminal], ['To Terminal', d.to_terminal],
      ['Departure / Arrival', [d.dep_time, d.arr_time].filter(Boolean).join(' → ')],
      ['Duration', d.duration], ['Ticket Ref', d.ticket_ref], ['Phone', d.phone],
    ];
    case 'WALK': return [
      ['Route Type', d.route_type],
      ['From', d.from_location || d.from_address],
      ['To', d.to_location || d.to_address],
      ['Distance / Duration', [d.distance, d.duration].filter(Boolean).join('  ·  ')],
      ['Route Notes', d.route_notes],
    ];
    case 'EXCURSION': return [
      ['Attraction / Category', [d.name, d.category].filter(Boolean).join('  ·  ')],
      ['Location', d.location || d.address],
      ['Opening Hours', d.opening_hours], ['Duration', d.duration],
      ['Ticket Included', d.ticket_included], ['Ticket Ref', d.ticket_ref],
      ['Phone', d.phone],
    ];
    case 'EATERIES': return [
      ['Restaurant', d.restaurant_name], ['Cuisine', d.cuisine],
      ['Meal Type', d.meal_type], ['Address', d.address],
      ['Hours', d.opening_hours], ['Price Range', d.price_range],
      ['Phone', d.phone], ['Dietary Note', d.dietary_note],
      ['Reservation', d.reservation_advice],
    ];
    case 'MUST_TRY': return [
      ['Category', d.category], ['Location', d.location],
      ['Address', d.address], ['Price Range', d.price_range],
    ];
    case 'INFO': return [
      ['Severity', d.severity],
      ['Message', d.content],
    ];
    default: return [];
  }
};
