import React, { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { isDay, show } from './days';

/** Months from now to December of next year, plus any exact date. */
export default function MonthMenu({ label, day, today, onPick }) {
  const [open, setOpen] = useState(false);
  const [exact, setExact] = useState(false);
  const thisYear = Number(today.slice(0, 4));
  const years = [thisYear, thisYear + 1].map(year => ({
    year,
    months: Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter(m => m >= today.slice(0, 7)),
  }));
  const pick = (value) => { setOpen(false); setExact(false); onPick(value); };
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    if (!step || e.target.tagName !== 'BUTTON') return;
    e.preventDefault();
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    buttons[Math.min(buttons.length - 1, Math.max(0, buttons.indexOf(e.target) + step))].focus();
  };

  return (
    <Popover.Root open={open} onOpenChange={o => { setOpen(o); setExact(false); }}>
      <Popover.Trigger className="v16-btn plain v16-month-name"><ChevronDown size={18} />{label}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="v16-panel v16-months" align="start" sideOffset={6} collisionPadding={10}
          aria-label="Select month" onKeyDown={onKeyDown}
          onOpenAutoFocus={e => { e.preventDefault(); const box = e.currentTarget; (box.querySelector('[aria-pressed=true]') || box.querySelector('button')).focus(); }}>
          {years.map(({ year, months }) => (
            <section key={year}>
              <strong>{year}</strong>
              <div>
                {months.map(m => (
                  <button type="button" key={m} aria-pressed={day.startsWith(m)} aria-label={show(`${m}-01`, 'MMMM yyyy')}
                    onClick={() => pick(`${m}-01`)}>{show(`${m}-01`, 'MMMM')}</button>
                ))}
              </div>
            </section>
          ))}
          {exact ? (
            <form className="v16-row" onSubmit={e => { e.preventDefault(); const v = e.currentTarget.elements.date.value; if (isDay(v)) pick(v); }}>
              <input className="v16-input" type="date" name="date" aria-label="Date" autoFocus required min="2000-01-01" max="2199-12-31" defaultValue={day} />
              <button type="submit" className="v16-btn primary">Show</button>
            </form>
          ) : <button type="button" className="exact" onClick={() => setExact(true)}>Go to a specific date</button>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
