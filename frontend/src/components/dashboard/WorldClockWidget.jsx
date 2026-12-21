import React, { useState, useEffect } from 'react';
import { Globe } from 'lucide-react';

const CITIES = [
  { name: 'Mumbai',       tz: 'Asia/Kolkata',        flag: '🇮🇳', abbr: 'IST'  },
  { name: 'Zurich',       tz: 'Europe/Zurich',        flag: '🇨🇭', abbr: 'CET'  },
  { name: 'London',       tz: 'Europe/London',        flag: '🇬🇧', abbr: 'GMT'  },
  { name: 'Melbourne',    tz: 'Australia/Melbourne',  flag: '🇦🇺', abbr: 'AEDT' },
  { name: 'Bali',         tz: 'Asia/Makassar',        flag: '🇮🇩', abbr: 'WITA' },
  { name: 'Ho Chi Minh',  tz: 'Asia/Ho_Chi_Minh',    flag: '🇻🇳', abbr: 'ICT'  },
  { name: 'New York',     tz: 'America/New_York',     flag: '🇺🇸', abbr: 'ET'   },
  { name: 'Toronto',      tz: 'America/Toronto',      flag: '🇨🇦', abbr: 'ET'   },
  { name: 'Tokyo',        tz: 'Asia/Tokyo',           flag: '🇯🇵', abbr: 'JST'  },
  { name: 'Bogota',       tz: 'America/Bogota',       flag: '🇨🇴', abbr: 'COT'  },
  { name: 'Mexico City',  tz: 'America/Mexico_City',  flag: '🇲🇽', abbr: 'CST'  },
  { name: 'Miami',        tz: 'America/New_York',     flag: '🇺🇸', abbr: 'ET'   },
  { name: 'Dubai',        tz: 'Asia/Dubai',           flag: '🇦🇪', abbr: 'GST'  },
  { name: 'Singapore',    tz: 'Asia/Singapore',       flag: '🇸🇬', abbr: 'SGT'  },
];

function getCityInfo(tz) {
  try {
    const now = new Date();
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(now).map(p => [p.type, p.value])
    );
    const hour = parseInt(parts.hour, 10);
    const hhmm = `${parts.hour}:${parts.minute}`;
    const isDay = hour >= 6 && hour < 20;
    const dayStr = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, weekday: 'short', day: 'numeric', month: 'short',
    }).format(now);
    const tzShort = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, timeZoneName: 'short',
    }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value || '';
    return { hhmm, isDay, dayStr, tzShort };
  } catch {
    return { hhmm: '--:--', isDay: true, dayStr: '', tzShort: '' };
  }
}

const VISIBLE = 4;          // cities shown at once
const ROTATE_MS = 60000;   // move one city along every minute (Plan 001)

export default function WorldClockWidget() {
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [nextAt, setNextAt] = useState(() => Date.now() + ROTATE_MS);
  const [paused, setPaused] = useState(false);

  // One-second tick keeps the times and the countdown current.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Advance the window when the countdown runs out, unless the mouse is over it.
  useEffect(() => {
    if (paused) { setNextAt(n => Math.max(n, Date.now() + 1000)); return; }
    if (now >= nextAt) {
      setOffset(o => (o + 1) % CITIES.length);
      setNextAt(Date.now() + ROTATE_MS);
    }
  }, [now, nextAt, paused]);

  const visible = Array.from({ length: VISIBLE }, (_, i) => CITIES[(offset + i) % CITIES.length]);
  const secsLeft = Math.max(0, Math.ceil((nextAt - now) / 1000));
  const countdown = `${Math.floor(secsLeft / 60)}:${String(secsLeft % 60).padStart(2, '0')}`;

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ backgroundColor: 'var(--surface)', boxShadow: 'var(--shadow-1), var(--inner-glow)' }}
      data-testid="world-clock-widget"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: '1px solid var(--stroke-soft)' }}
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" style={{ color: 'var(--cta)' }} />
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--app-fg)' }}>
            World Clock
          </p>
        </div>
        <span className="text-[10px] font-mono" style={{ color: 'var(--app-muted)' }}>
          {paused ? 'Paused' : `Next city in ${countdown}`}
        </span>
      </div>

      {/* Four cities at a time */}
      <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 content-center">
        {visible.map(city => {
          const { hhmm, isDay, dayStr, tzShort } = getCityInfo(city.tz);
          return (
            <div
              key={city.name}
              className="flex flex-col items-center justify-center p-3 rounded-xl border"
              style={{ background: 'var(--surface-2)', borderColor: 'var(--stroke-soft)' }}
              data-testid={`clock-${city.name.toLowerCase().replace(/\s+/g, '-')}`}
              title={dayStr}
            >
              <span className="text-lg leading-none">{city.flag}</span>
              <p className="text-xs font-semibold mt-1.5 text-center leading-tight" style={{ color: 'var(--app-fg)' }}>
                {city.name}
              </p>
              <p className="text-xl font-mono font-bold mt-1 tracking-tight" style={{ color: 'var(--cta)' }}>
                {hhmm}
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--app-muted)' }}>
                {isDay ? '☀️' : '🌙'} {tzShort || city.abbr} · {dayStr.split(',')[0]}
              </p>
            </div>
          );
        })}
      </div>

      {/* Position dots */}
      <div className="flex items-center justify-center gap-1 pb-3">
        {CITIES.map((c, i) => {
          const shown = ((i - offset + CITIES.length) % CITIES.length) < VISIBLE;
          return (
            <button
              key={c.name}
              aria-label={`Show ${c.name}`}
              onClick={() => { setOffset(i); setNextAt(Date.now() + ROTATE_MS); }}
              className="rounded-full"
              style={{
                width: shown ? 8 : 5, height: 5,
                backgroundColor: shown ? 'var(--cta)' : 'var(--stroke)',
                transition: 'width 200ms ease',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
