import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plane, Train, Bus, Ship, ChevronRight, ArrowRight } from 'lucide-react';
import { transportAPI } from '../../services/api';

// Upcoming departures (Travel Desk spec): every flight, train, bus and ferry
// booking in Transport, soonest first. Taxis and cancelled bookings are left out.
const DEPARTURE_MODES = {
  flight: { icon: Plane, label: 'Flight' },
  train:  { icon: Train, label: 'Train'  },
  bus:    { icon: Bus,   label: 'Bus'    },
  ferry:  { icon: Ship,  label: 'Ferry'  },
};

const MAX_ROWS = 8;

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sortKey(b) {
  return `${(b.dep_date || '').slice(0, 10)}T${b.dep_time || '00:00'}`;
}

function daysUntil(dateStr) {
  const today = new Date(todayISO());
  const dep = new Date((dateStr || '').slice(0, 10));
  return Math.round((dep - today) / 86400000);
}

function whenLabel(dateStr) {
  const n = daysUntil(dateStr);
  if (Number.isNaN(n)) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `in ${n} days`;
}

function formatDate(dateStr) {
  try {
    return new Date((dateStr || '').slice(0, 10)).toLocaleDateString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short',
    });
  } catch { return dateStr; }
}

export function pickUpcomingDepartures(bookings) {
  const today = todayISO();
  return (bookings || [])
    .filter(b => DEPARTURE_MODES[(b.transport_type || '').toLowerCase()])
    .filter(b => (b.status || '').toLowerCase() !== 'cancelled')
    .filter(b => (b.dep_date || '').slice(0, 10) >= today)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

export default function UpcomingDeparturesWidget() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    transportAPI.list()
      .then(res => { if (!cancelled) setRows(pickUpcomingDepartures(res.data)); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="hud-panel overflow-hidden" data-testid="upcoming-departures">
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid var(--stroke-soft)' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--app-fg)' }}>
          Upcoming departures
          <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--app-muted)' }}>
            ({rows.length})
          </span>
        </p>
        <button
          onClick={() => navigate('/app/transport')}
          className="text-xs flex items-center gap-1"
          style={{ color: 'var(--cta)' }}
        >
          View all in Transport <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {loading ? (
        <p className="px-4 py-8 text-sm text-center" style={{ color: 'var(--app-muted)' }}>Loading departures…</p>
      ) : failed ? (
        <p className="px-4 py-8 text-sm text-center" style={{ color: 'var(--danger)' }}>Couldn't load Transport bookings.</p>
      ) : rows.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <Plane className="w-7 h-7 mx-auto mb-2" style={{ color: 'var(--app-muted)', opacity: 0.35 }} />
          <p className="text-sm" style={{ color: 'var(--app-muted)' }}>No upcoming flights, trains, buses or ferries.</p>
        </div>
      ) : (
        <div>
          {rows.slice(0, MAX_ROWS).map(b => {
            const mode = DEPARTURE_MODES[b.transport_type.toLowerCase()];
            const Icon = mode.icon;
            const when = whenLabel(b.dep_date);
            const soon = daysUntil(b.dep_date) <= 1;
            return (
              <div
                key={b.id}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                style={{ borderBottom: '1px solid var(--stroke-soft)' }}
                onClick={() => navigate('/app/transport')}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--cta-5)'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                data-testid="departure-row"
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: 'var(--cta-10)', color: 'var(--cta)' }}
                  title={mode.label}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate flex items-center gap-1.5" style={{ color: 'var(--app-fg)' }}>
                    {b.from_location}
                    <ArrowRight className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--app-muted)' }} />
                    {b.to_location}
                  </p>
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--app-muted)' }}>
                    {[b.client_name, [b.carrier_name, b.carrier_code].filter(Boolean).join(' '), b.booking_ref && `PNR ${b.booking_ref}`]
                      .filter(Boolean).join(' · ') || mode.label}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-mono" style={{ color: 'var(--app-fg)' }}>
                    {formatDate(b.dep_date)}{b.dep_time ? ` ${b.dep_time}` : ''}
                  </p>
                  <p
                    className="text-[11px] mt-0.5 font-semibold"
                    style={{ color: soon ? 'var(--danger)' : 'var(--app-muted)' }}
                  >
                    {when}
                  </p>
                </div>
              </div>
            );
          })}
          {rows.length > MAX_ROWS && (
            <button
              onClick={() => navigate('/app/transport')}
              className="w-full px-4 py-2.5 text-xs flex items-center justify-center gap-1"
              style={{ color: 'var(--app-muted)' }}
            >
              {rows.length - MAX_ROWS} more in Transport <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
