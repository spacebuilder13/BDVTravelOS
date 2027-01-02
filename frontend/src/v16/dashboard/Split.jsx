import React, { useCallback, useEffect, useRef, useState } from 'react';

const SAVED = 'bdvWideRatio';
const CALENDAR_WIDTH = (25.8 * 96) / 2.54; // 25.8 cm, the size asked for in the design
const MIN_CALENDAR = 425;
const MIN_AGENDA = 370;
const GAP = 20;

const saved = () => { try { return Number(localStorage.getItem(SAVED)) || 0; } catch { return 0; } };

/** Two panels side by side with a handle between them. They stack when the page is narrow. */
export default function Split({ children }) {
  const box = useRef(null);
  const [ratio, setRatio] = useState(saved); // 0 means the default width
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState(null);

  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => { try { localStorage.setItem(SAVED, ratio); } catch { /* the width just isn't remembered */ } }, [ratio]);

  const area = width - GAP;
  const wide = area >= MIN_CALENDAR + MIN_AGENDA;
  const low = MIN_CALENDAR / area;
  const high = Math.max(low, Math.min(0.75, 1 - MIN_AGENDA / area));
  const clamp = useCallback(v => Math.max(low, Math.min(high, v)), [low, high]);
  const now = clamp(ratio || CALENDAR_WIDTH / area);

  const onKeyDown = (e) => {
    const next = { ArrowLeft: now - 0.01, ArrowRight: now + 0.01, Home: low, End: high, Enter: 0 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setRatio(next && clamp(next));
  };

  return (
    <div ref={box} className={`v16-split${wide ? ' wide' : ''}`}
      style={wide ? { gridTemplateColumns: `${area * now}px minmax(0, 1fr)` } : undefined}>
      {children}
      {wide && (
        <div className="v16-grip" role="separator" tabIndex={0} aria-orientation="vertical"
          aria-label="Calendar width. Drag or use the arrow keys. Double-click to reset."
          title="Drag to resize. Double-click to reset."
          aria-valuemin={Math.round(low * 100)} aria-valuemax={Math.round(high * 100)} aria-valuenow={Math.round(now * 100)}
          style={{ left: area * now + GAP / 2 }}
          onKeyDown={onKeyDown} onDoubleClick={() => setRatio(0)}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(e.clientX - area * now); }}
          onPointerMove={e => drag !== null && setRatio(clamp((e.clientX - drag) / area))}
          onLostPointerCapture={() => setDrag(null)} />
      )}
    </div>
  );
}
