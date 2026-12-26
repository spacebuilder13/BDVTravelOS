import React, { useCallback, useState } from 'react';
import { ArrowRight, FolderOpen, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { enquiriesAPI } from '../../services/api';
import { PageHead, PageState, Panel } from '../leads/parts';
import { shortDate } from '../leads/format';
import { useRecord } from '../leads/useRecord';
import { draftFrom, fromFile } from './draft';
import { Pick } from './sheet';

const refOf = (e) => [e.destination, e.travel_date && shortDate(e.travel_date), e.phone].filter(Boolean).join(' · ');

/** Chooses the enquiry and the trip type. */
export default function Start({ onStart }) {
  const load = useCallback(() => enquiriesAPI.list().then(r => ({ list: r.data || [] })), []);
  const { data, status, reload } = useRecord(load);
  const [text, setText] = useState('');
  const [enquiry, setEnquiry] = useState(null);
  const [kind, setKind] = useState('international');
  const [error, setError] = useState('');
  const query = text.trim().toLowerCase();
  const found = query ? (data?.list || []).filter(e => [e.client_name, e.destination, e.phone, e.email].some(v => v?.toLowerCase().includes(query))).slice(0, 8) : [];
  const open = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { onStart(fromFile(await file.text())); } catch { setError('This file is not a TravelOS costing draft.'); }
  };
  return (
    <>
      <PageHead title="Trip costing" hint="Basic details" />
      <div className="v16-stack v16-narrow">
        <Panel title="Find a client or enquiry" action={<Link className="v16-btn" to="/app/crm">Leads &amp; Clients</Link>}>
          {data ? (
            <>
              <input className="v16-input" type="search" aria-label="Find a client or enquiry" placeholder="Client name, phone or destination" value={text} onChange={e => setText(e.target.value)} />
              {found.map(e => (
                <button type="button" className="v16-item" key={e.id} onClick={() => { setEnquiry(e); setText(''); }}>
                  <span className="v16-tile blue"><UserRound size={18} /></span><span className="v16-item-text"><b>{e.client_name}</b><small>{refOf(e)}</small></span>
                </button>
              ))}
              {!found.length && <p className="v16-hint" role="status">{query ? 'Nothing matches this search.' : 'Choose an enquiry to load the trip.'}</p>}
            </>
          ) : <PageState failed={status === 'failed'} onRetry={reload} />}
        </Panel>
        <Panel title="Trip type">
          <p className="v16-row"><UserRound size={18} />{enquiry ? [enquiry.client_name, refOf(enquiry)].filter(Boolean).join(' · ') : 'No enquiry chosen yet'}</p>
          <Pick label="Trip type" options={[['domestic', 'Domestic'], ['international', 'International']]} value={kind} onChange={setKind} />
          <div className="v16-between v16-wrap v16-submit-row">
            <label className="v16-btn"><FolderOpen size={18} />Open a draft file<input type="file" className="sr-only" accept=".json,application/json" onChange={open} /></label>
            <button type="button" className="v16-btn primary" disabled={!enquiry} onClick={() => onStart(draftFrom(kind, enquiry))}>Continue to costing<ArrowRight size={18} /></button>
          </div>
          {error && <p className="v16-error" role="alert">{error}</p>}
        </Panel>
      </div>
    </>
  );
}
