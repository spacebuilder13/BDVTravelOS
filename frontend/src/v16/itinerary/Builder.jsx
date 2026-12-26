import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, FileCheck2, Pencil, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { itineraryAPI } from '../../services/api';
import Modal from '../Modal';
import { PageHead } from '../leads/parts';
import BlockForm from './BlockForm';
import BuildForm from './BuildForm';
import Day from './Day';
import DetailsForm from './DetailsForm';
import QuoteForm from './QuoteForm';
import { STATUS, applyBuilt, confirmedOnly, dates, emptyDay, toSave, travellers } from './blocks';
import { daysFrom, tripFrom } from './fromQuote';

const inOrder = (blocks) => [...blocks].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

/** One itinerary being edited. Changes stay in the page until Save. */
export default function Builder({ start, library, onBack, onDirty, onSaved, onDeleted }) {
  const [trip, setTrip] = useState(() => ({ ...start, days: (start.days || []).map(d => ({ ...d, blocks: d.blocks || [] })) }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [dialog, setDialog] = useState(null); // 'details', 'quote', 'build', 'delete' or { day, block }
  const close = () => setDialog(null);
  useEffect(() => { onDirty(dirty); return () => onDirty(false); }, [dirty, onDirty]);

  const change = (next) => { setTrip(next); setDirty(true); };
  const setDays = (edit) => change(t => ({ ...t, days: edit(t.days).map((d, i) => ({ ...d, day_number: i + 1 })) }));
  const setDay = (at, values) => setDays(days => days.map((d, i) => (i === at ? { ...d, ...values(d) } : d)));
  const setBlocks = (at, edit) => setDay(at, d => ({ blocks: edit(d.blocks).map((b, i) => ({ ...b, order: i })) }));
  const saveBlock = (block, to) => {
    const { day, block: old } = dialog;
    if (to !== day) {
      setDays(days => days.map((d, i) => {
        const others = d.blocks.filter(b => b.id !== block.id);
        return { ...d, blocks: (i === to ? inOrder([...others, block]) : others).map((b, order) => ({ ...b, order })) };
      }));
      close();
      return;
    }
    // A block goes to its time of day, as before. Blocks without a time come last.
    setBlocks(day, blocks => inOrder(old ? blocks.map(b => (b.id === old.id ? block : b)) : [...blocks, block]));
    close();
  };
  const move = (day, id, by) => setBlocks(day, blocks => {
    const next = [...blocks];
    const at = next.findIndex(b => b.id === id);
    if (!next[at + by]) return blocks;
    [next[at], next[at + by]] = [next[at + by], next[at]];
    return next;
  });

  const fill = (quote) => {
    const { days, undated } = daysFrom(quote, trip.days);
    // The quote fills only the trip details that are still empty.
    const details = Object.fromEntries(Object.entries(tripFrom(quote)).filter(([key]) => !trip[key]));
    change(t => ({ ...t, ...details, days }));
    close();
    toast.success(undated ? `Filled from the quote. ${undated} item${undated === 1 ? ' has' : 's have'} no date in the costing, so check the last day.` : 'Filled from the quote. Check it, then save.');
  };

  const save = async () => {
    setBusy('save');
    const sent = trip;
    try {
      const { data } = await itineraryAPI.update(trip.id, toSave(trip));
      onSaved(data);
      setTrip(now => { if (now === sent) setDirty(false); return now; });
      toast.success('Itinerary saved');
    } catch {
      toast.error('Could not save. Your changes are still here, please try again.');
    }
    setBusy('');
  };
  const download = async () => {
    const { trip: final, kept, left } = confirmedOnly(trip);
    if (!kept) { toast.error('Nothing is marked Booked or Included yet, so there is nothing to put in the PDF.'); return; }
    setBusy('pdf');
    try {
      const { downloadItineraryPdf } = await import('./pdf');
      const pages = await downloadItineraryPdf(final);
      toast.success(`PDF ready, ${pages} pages.${left ? ` ${left} suggested or optional item${left === 1 ? ' was' : 's were'} left out.` : ''}`);
    } catch (error) {
      console.error('Itinerary PDF:', error);
      toast.error('Could not make the PDF. Please try again.');
    }
    setBusy('');
  };
  const remove = async () => {
    setBusy('delete');
    try {
      await itineraryAPI.delete(trip.id);
      toast.success('Itinerary deleted');
      onDeleted(trip.id);
    } catch {
      toast.error('Could not delete it. Please try again.');
      setBusy('');
    }
  };

  return (
    <>
      <PageHead title={trip.title} hint={[trip.client_name, trip.destination, dates(trip), travellers(trip), trip.meal_preference].filter(Boolean).join(' · ')}>
        <button type="button" className="v16-btn" onClick={() => setDialog('quote')}><FileCheck2 size={18} />Fill from quote</button>
        <button type="button" className="v16-btn" onClick={() => setDialog('build')}><Sparkles size={18} />Build with AI</button>
        <button type="button" className="v16-btn" disabled={!!busy} onClick={download}><Download size={18} />{busy === 'pdf' ? 'Making PDF…' : 'Itinerary PDF'}</button>
        <button type="button" className="v16-btn primary" disabled={!dirty || !!busy} onClick={save}><Save size={18} />{busy === 'save' ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button>
      </PageHead>
      <div className="v16-itinerary open">
        {library}
        <div className="v16-stack">
          <div className="v16-row v16-trip-tools">
            <button type="button" className="v16-btn v16-to-library" onClick={onBack}><ArrowLeft size={18} />Trip library</button>
            <select className="v16-input" aria-label="Itinerary status" value={trip.status || 'draft'} onChange={e => change(t => ({ ...t, status: e.target.value }))}>
              {Object.entries(STATUS).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
            </select>
            <button type="button" className="v16-btn" onClick={() => setDialog('details')}><Pencil size={18} />Trip details</button>
            <button type="button" className="v16-btn plain" onClick={() => setDialog('delete')}><Trash2 size={18} />Delete</button>
          </div>
          {trip.days.map((d, i) => (
            <Day key={i} day={d} only={trip.days.length === 1} onAdd={() => setDialog({ day: i })} onEdit={block => setDialog({ day: i, block })}
              onMove={(id, by) => move(i, id, by)} onChange={values => setDay(i, () => values)} onRemove={() => setDays(days => days.filter((_, n) => n !== i))} />
          ))}
          <div><button type="button" className="v16-btn" onClick={() => setDays(days => [...days, emptyDay(days.length + 1)])}><Plus size={18} />Add day</button></div>
        </div>
      </div>
      {dialog?.day !== undefined && <BlockForm block={dialog.block} days={trip.days} day={dialog.day} onClose={close} onDone={saveBlock} onDelete={() => { setBlocks(dialog.day, blocks => blocks.filter(b => b.id !== dialog.block.id)); close(); }} />}
      {dialog === 'details' && <DetailsForm itinerary={trip} onClose={close} onDone={values => { change(t => ({ ...t, ...values })); close(); }} />}
      {dialog === 'quote' && <QuoteForm itinerary={trip} onClose={close} onChoose={fill} />}
      {dialog === 'build' && <BuildForm itinerary={trip} onClose={close} onBuilt={built => { change(t => applyBuilt(t, built)); close(); toast.success('Itinerary built. Check it, then save.'); }} />}
      {dialog === 'delete' && (
        <Modal title="Delete this itinerary?" onClose={close}>
          <p>{trip.title} and all its days will be deleted for everyone. This can’t be undone.</p>
          <div className="v16-row">
            <button type="button" className="v16-btn" onClick={close}>Keep it</button>
            <button type="button" className="v16-btn v16-danger" disabled={!!busy} onClick={remove}><Trash2 size={18} />Delete for good</button>
          </div>
        </Modal>
      )}
    </>
  );
}
