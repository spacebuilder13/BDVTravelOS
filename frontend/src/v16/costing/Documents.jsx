import React from 'react';
import { Plus } from 'lucide-react';
import { Entry, PersonPrices, Remove, useSheet } from './sheet';

const KINDS = [['visas', 'Visa', 'Visa country', 'Add country'], ['policies', 'Insurance', 'Insurance type', 'Add policy']];

/** Visa and insurance, priced in rupees for each person. */
export default function Documents() {
  const { draft, add } = useSheet();
  return (
    <div className="v16-two">
      {KINDS.map(([kind, title, label, more]) => (
        <div className="v16-cost-card" key={kind}>
          <div className="v16-between"><b>{title}</b><button type="button" className="v16-btn active" onClick={() => add(kind)}><Plus size={18} />{more}</button></div>
          {draft[kind].map((row, i) => (
            <div className="v16-line three" key={row.id}>
              <Entry label={label} path={`${kind}.${i}.label`} />
              <PersonPrices path={`${kind}.${i}`} label="₹ / person" />
              <Remove kind={kind} index={i} name={`${title.toLowerCase()} ${i + 1}`} />
            </div>
          ))}
          {!draft[kind].length && <p className="v16-hint">None added.</p>}
        </div>
      ))}
    </div>
  );
}
