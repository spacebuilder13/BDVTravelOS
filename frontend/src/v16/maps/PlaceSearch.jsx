import React, { useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import Modal from '../Modal';
import { Field } from '../leads/parts';

const KEY = 'bdv_maps_saved_places'; // shared with the current Maps page
const recent = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch { return []; }
};
const remember = (item) => {
  const list = [{ ...item, id: Date.now().toString(), timestamp: new Date().toISOString() }, ...recent().filter(p => p.label !== item.label)];
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch { /* the search still works */ }
};

const embed = ({ from, to }) => `https://maps.google.com/maps?${new URLSearchParams(
  from ? { saddr: from, daddr: to, dirflg: 'd', output: 'embed' } : { q: to, output: 'embed' })}`;
const page = ({ from, to }) => (from
  ? `https://www.google.com/maps/dir/${encodeURIComponent(from)}/${encodeURIComponent(to)}`
  : `https://www.google.com/maps/search/${encodeURIComponent(to)}`);

export default function PlaceSearch({ onClose }) {
  const [to, setTo] = useState('');
  const [from, setFrom] = useState('');
  const [found, setFound] = useState(null);
  const [places, setPlaces] = useState(recent);

  const look = (search) => {
    setTo(search.to);
    setFrom(search.from);
    setFound(search);
    remember(search.from
      ? { type: 'route', label: `${search.from} → ${search.to}`, sublabel: 'Route', routeFrom: search.from, routeTo: search.to }
      : { type: 'search', label: search.to, query: search.to });
    setPlaces(recent());
  };
  const submit = (e) => {
    e.preventDefault();
    if (to.trim()) look({ to: to.trim(), from: from.trim() });
  };

  return (
    <Modal title="Search a place" onClose={onClose} data-testid="v16-place-search">
      <form onSubmit={submit} className="v16-fields two">
        <Field label="Place"><input className="v16-input" autoFocus value={to} onChange={e => setTo(e.target.value)} /></Field>
        <Field label="Directions from (optional)"><input className="v16-input" value={from} onChange={e => setFrom(e.target.value)} /></Field>
        <button type="submit" className="v16-btn primary v16-start" disabled={!to.trim()}><Search size={18} />Search</button>
      </form>
      {found && (
        <>
          <iframe className="v16-map" title={`Map of ${found.to}`} src={embed(found)} referrerPolicy="no-referrer-when-downgrade" />
          <a className="v16-btn v16-start" href={page(found)} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={18} />Open in Google Maps</a>
        </>
      )}
      {!found && places.length > 0 && (
        <div className="v16-recent">
          <p className="v16-hint">Recent searches on this device</p>
          <div className="v16-tabs">
            {places.slice(0, 8).map(p => (
              <button type="button" key={p.id} className="v16-btn plain"
                onClick={() => look(p.type === 'route' ? { from: p.routeFrom, to: p.routeTo } : { from: '', to: p.query || p.label })}>{p.label}</button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
