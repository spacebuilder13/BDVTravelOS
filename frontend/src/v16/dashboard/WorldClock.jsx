import React, { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import Modal from '../Modal';
import { Panel } from '../leads/parts';

const SAVED = 'bdv-v16-clocks';
const DEFAULT = ['Asia/Kolkata', 'Europe/London', 'Europe/Zurich', 'Asia/Dubai'];
const cityOf = (zone) => zone.split('/').pop().replace(/_/g, ' ');
const isZone = (zone) => { try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; } };

function savedZones() {
  try {
    const zones = JSON.parse(localStorage.getItem(SAVED));
    if (Array.isArray(zones) && zones.length === DEFAULT.length && zones.every(isZone)) return zones;
  } catch { /* use the usual four */ }
  return DEFAULT;
}

function EditClocks({ zones, onSave, onClose }) {
  const [draft, setDraft] = useState(zones);
  const all = [...new Set([...DEFAULT, ...zones, ...(Intl.supportedValuesOf?.('timeZone') || [])])].sort();
  return (
    <Modal title="World clock" onClose={onClose}>
      <div className="v16-fields two">
        {draft.map((zone, i) => (
          <select key={i} className="v16-input" aria-label={`Clock ${i + 1}`} value={zone}
            onChange={e => setDraft(d => d.map((z, j) => (j === i ? e.target.value : z)))}>
            {all.map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
          </select>
        ))}
      </div>
      <button type="button" className="v16-btn primary" onClick={() => onSave(draft)}>Apply</button>
    </Modal>
  );
}

export default function WorldClock() {
  const [zones, setZones] = useState(savedZones);
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(timer);
  }, []);

  const save = (next) => {
    setZones(next);
    setEditing(false);
    try { localStorage.setItem(SAVED, JSON.stringify(next)); } catch { /* kept until the page closes */ }
  };

  return (
    <Panel title="World clock" action={<button type="button" className="v16-btn plain" onClick={() => setEditing(true)}><SlidersHorizontal size={18} />Edit</button>}>
      <div className="v16-clocks">
        {zones.map((zone, i) => {
          const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone });
          const [h, m] = time.split(':').map(Number);
          return (
            <div key={i}>
              <span className="face" aria-hidden="true">
                <i style={{ height: 14, transform: `rotate(${30 * h + m / 2}deg)` }} />
                <i style={{ height: 20, transform: `rotate(${6 * m}deg)` }} />
              </span>
              {cityOf(zone)}<b>{time}</b>
            </div>
          );
        })}
      </div>
      {editing && <EditClocks zones={zones} onSave={save} onClose={() => setEditing(false)} />}
    </Panel>
  );
}
