import React, { useState } from 'react';
import Modal from '../Modal';
import { Field } from '../leads/parts';
import { quoteName, useConfirmed } from './useConfirmed';

/** Chooses the confirmed quote whose services go into the open itinerary. */
export default function QuoteForm({ itinerary, onClose, onChoose }) {
  const { quotes, failed } = useConfirmed();
  const [picked, setPicked] = useState(null);
  const likely = quotes?.find(q => q.itinerary_id === itinerary.id) || quotes?.find(q => itinerary.enquiry_id && q.enquiry_id === itinerary.enquiry_id);
  const quote = quotes?.find(q => q.id === (picked ?? likely?.id));
  const rows = quote?.items?.length || 0;
  return (
    <Modal title="Fill from a confirmed quote" onClose={onClose} data-testid="v16-quote-fill">
      <Field label="Confirmed quote">
        <select className="v16-input" value={quote?.id || ''} disabled={!quotes?.length} onChange={e => setPicked(e.target.value)}>
          <option value="">{quotes ? 'Choose a quote' : 'Loading…'}</option>
          {quotes?.map(q => <option key={q.id} value={q.id}>{quoteName(q)}</option>)}
        </select>
      </Field>
      {quotes?.length === 0 && <p className={failed ? 'v16-error' : 'v16-hint'} role="status">{failed ? 'Could not load the quotes. Close this and try again.' : 'No confirmed quotes yet. Mark a quote as Accepted first.'}</p>}
      <p className="v16-hint">{quote ? `${rows} item${rows === 1 ? '' : 's'} from the costing will be placed on their dates. ` : ''}Prices and markup are never copied. Anything you added yourself stays.</p>
      <div className="v16-row">
        <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
        <button type="button" className="v16-btn primary" disabled={!rows} onClick={() => onChoose(quote)}>Fill itinerary</button>
      </div>
    </Modal>
  );
}
