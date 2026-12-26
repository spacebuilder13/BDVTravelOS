import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Tabs } from '../leads/parts';
import MonthMenu from './MonthMenu';
import { inMonth, monthGrid, move, show, weekOf } from './days';
import { plural, tally } from './services';

const VIEWS = [{ id: 'month', name: 'Month' }, { id: 'week', name: 'Week' }];
const STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 7, ArrowUp: -7 };
const SWIPE = 55;

function Day({ day, items, selected, today, outside, onSelect, onPeek }) {
  const { total, urgent, services } = tally(items);
  return (
    <button type="button" data-day={day} aria-pressed={selected} aria-current={today ? 'date' : undefined}
      aria-label={`${show(day, 'd MMMM')}, ${plural(total, 'item')}, ${urgent} urgent`}
      className={`v16-day${outside ? ' outside' : ''}`} tabIndex={selected ? 0 : -1}
      onClick={onSelect} onPointerEnter={onPeek} onFocus={onPeek}>
      <span className="num">{Number(day.slice(8))}{urgent > 0 && <i>{urgent}</i>}</span>
      <span className="icons">{services.map(({ id, icon: Icon, tone }) => <Icon key={id} size={12} className={`v16-ink ${tone}`} />)}</span>
      <span className="total">{total ? <>{total}<span> {total === 1 ? 'item' : 'items'}</span></> : '–'}</span>
    </button>
  );
}

export default function Calendar({ day, today, byDay, ready, view, onView, onDay, service, onService, onAdd }) {
  const [peek, setPeek] = useState(null);
  const grid = useRef(null);
  const moveFocus = useRef(false);
  const touch = useRef(null);
  const week = view === 'week';
  const days = week ? weekOf(day) : monthGrid(day);
  const on = (d) => byDay[d] || [];
  const chosen = tally(on(day));
  const looking = peek && days.includes(peek) ? peek : day;
  const seen = tally(on(looking));

  // Arrow keys keep the focus on the day they move to.
  useEffect(() => {
    if (moveFocus.current) grid.current?.querySelector(`[data-day="${day}"]`)?.focus({ preventScroll: true });
    moveFocus.current = false;
  }, [day]);

  const shift = (way) => onDay(week ? move(day, 7 * way) : inMonth(day, way));
  const onKeyDown = (e) => {
    const step = STEPS[e.key];
    if (!step || !e.target.dataset.day) return;
    e.preventDefault();
    moveFocus.current = true;
    onDay(move(day, step));
  };
  const onTouchEnd = (e) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const x = e.changedTouches[0].clientX - start.clientX;
    const y = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.6) shift(x < 0 ? 1 : -1);
  };

  return (
    <section className="v16-panel v16-card v16-calendar" aria-busy={!ready} data-testid="v16-calendar">
      <div className="v16-period">
        <MonthMenu day={day} today={today} onPick={onDay}
          label={week ? `${show(days[0], 'd MMM')} – ${show(days[6], 'd MMM')}` : show(day, 'MMMM yyyy')} />
        <button type="button" className="v16-btn" aria-label={week ? 'Previous week' : 'Previous month'} onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="v16-btn" onClick={() => onDay(today)}>Today</button>
        <button type="button" className="v16-btn" aria-label={week ? 'Next week' : 'Next month'} onClick={() => shift(1)}><ChevronRight size={18} /></button>
        <Tabs label="Calendar view" options={VIEWS} value={view} onChange={onView} />
      </div>

      <div className="v16-days" ref={grid} onKeyDown={onKeyDown} onPointerLeave={() => setPeek(null)} onBlur={() => setPeek(null)}
        onTouchStart={e => { [touch.current] = e.touches; }} onTouchEnd={onTouchEnd}>
        {days.slice(0, 7).map(d => <span key={d} className="weekday" aria-hidden="true">{show(d, 'EEE')}</span>)}
        {days.map(d => (
          <Day key={d} day={d} items={on(d)} selected={d === day} today={d === today}
            outside={!week && d.slice(0, 7) !== day.slice(0, 7)} onSelect={() => onDay(d)} onPeek={() => setPeek(d)} />
        ))}
      </div>

      {week && (
        <div className="v16-week">
          {days.map(d => {
            const t = tally(on(d));
            return (
              <button type="button" key={d} className={`v16-btn ${d === day ? 'active' : 'plain'}`} onClick={() => onDay(d)}>
                <b>{show(d, 'EEE d MMM')}</b><span>{plural(t.total, 'item')}</span>
                <span className={t.urgent ? 'late' : ''}>{t.urgent} urgent</span>
              </button>
            );
          })}
        </div>
      )}

      {chosen.services.length > 0 && (
        <div className="v16-services" role="group" aria-label="Filter the agenda by service">
          {chosen.services.map(({ id, icon: Icon, tone, count }) => (
            <button type="button" key={id} className={`v16-ink ${tone}`} aria-pressed={service === id} onClick={() => onService(service === id ? '' : id)}>
              <Icon size={15} />{id} <b>{count}</b>
            </button>
          ))}
        </div>
      )}
      <div className="v16-between v16-quick">
        <span>
          <b>{show(looking, 'd MMM')}</b>
          {ready ? <> · {plural(seen.total, 'item')} · {plural(seen.departures, 'flight')} · <b className={seen.urgent ? 'late' : ''}>{seen.urgent} urgent</b></> : ' · Loading…'}
        </span>
        <button type="button" className="v16-btn plain" onClick={onAdd}><Plus size={18} />Add task</button>
      </div>
    </section>
  );
}
