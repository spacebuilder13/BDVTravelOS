import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { itineraryAPI } from '../../services/api';
import Modal from '../Modal';
import { PageHead, PageState, Panel, Tag } from '../leads/parts';
import { useRecord } from '../leads/useRecord';
import Builder from './Builder';
import DetailsForm from './DetailsForm';
import { STATUS } from './blocks';

const fetchList = () => itineraryAPI.list().then(r => ({ list: r.data || [] }));

function Library({ list, openId, onOpen }) {
  const [text, setText] = useState('');
  const query = text.trim().toLowerCase();
  const shown = list.filter(i => !query || [i.title, i.client_name, i.destination].some(v => v?.toLowerCase().includes(query)));
  return (
    <Panel title="Trip library">
      <input className="v16-input" type="search" placeholder="Search trips" aria-label="Search trips" value={text} onChange={e => setText(e.target.value)} />
      <div className="v16-routes">
        {shown.map(i => {
          const [status, tone] = STATUS[i.status] || STATUS.draft;
          const days = i.days?.length || 0;
          return (
            <button type="button" className="v16-item" key={i.id} aria-pressed={i.id === openId} onClick={() => onOpen(i.id)}>
              <span className={`v16-tile ${tone}`}><BookOpen size={18} /></span>
              <span className="v16-item-text"><b>{i.title}</b><small>{[i.client_name, i.destination, `${days} day${days === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small></span>
              <Tag tone={tone}>{status}</Tag>
            </button>
          );
        })}
        {!shown.length && <p className="v16-hint">{list.length ? 'Nothing matches this search.' : 'No itineraries yet.'}</p>}
      </div>
    </Panel>
  );
}

function Open({ id, ...rest }) {
  const fetchOne = useCallback(() => itineraryAPI.get(id).then(r => r.data), [id]);
  const { data, status, reload } = useRecord(fetchOne);
  if (!data) return <><PageHead title="Itinerary Designer" hint="Plan each day, then send the client a PDF" /><PageState missing={status === 'missing'} failed={status === 'failed'} onRetry={reload} /></>;
  return <Builder start={data} {...rest} />;
}

export default function Itineraries() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { data, status, update, reload } = useRecord(fetchList);
  const [dirty, setDirty] = useState(false);
  const [next, setNext] = useState(null); // where to go once unsaved changes are given up
  const [creating, setCreating] = useState(false);
  const id = params.get('id') || state?.openItineraryId || '';
  const go = (to) => navigate(to ? `/app/itinerary?id=${to}` : '/app/itinerary');
  const leave = (action) => { if (dirty) setNext(() => action); else action(); };

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    // The menu and page links would otherwise leave at once and drop the changes.
    const hold = (e) => {
      const link = e.target.closest?.('a[href^="/"]');
      if (!link || link.target || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      setNext(() => () => navigate(link.getAttribute('href')));
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', hold, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', hold, true);
    };
  }, [dirty, navigate]);

  const list = data?.list || [];
  const add = <button type="button" className="v16-btn primary" onClick={() => setCreating(true)}><Plus size={18} />New itinerary</button>;
  const library = data
    ? <Library list={list} openId={id} onOpen={to => { if (to !== id) leave(() => go(to)); }} />
    : <PageState failed={status === 'failed'} onRetry={reload} />;

  return (
    <div data-testid="v16-itineraries">
      {id ? (
        <Open key={id} id={id} library={library} onBack={() => leave(() => go())} onDirty={setDirty}
          onSaved={saved => update({ list: list.map(i => (i.id === saved.id ? saved : i)) })}
          onDeleted={gone => { update({ list: list.filter(i => i.id !== gone) }); go(); }} />
      ) : (
        <>
          <PageHead title="Itinerary Designer" hint="Plan each day, then send the client a PDF">{add}</PageHead>
          <div className="v16-itinerary">{library}<div className="v16-panel v16-empty">Choose a trip from the library, or start a new itinerary.</div></div>
        </>
      )}
      {creating && <DetailsForm onClose={() => setCreating(false)} onDone={made => { setCreating(false); update({ list: [made, ...list] }); go(made.id); }} />}
      {next && (
        <Modal title="Leave without saving?" onClose={() => setNext(null)}>
          <p>Your changes to this itinerary haven’t been saved.</p>
          <div className="v16-row">
            <button type="button" className="v16-btn" onClick={() => setNext(null)}>Stay here</button>
            <button type="button" className="v16-btn v16-danger" onClick={() => { setNext(null); next(); }}>Leave without saving</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
