import React, { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, CalendarDays, ChevronRight, FileCheck, FileClock, FileText, Plus } from 'lucide-react';
import { alertsAPI, enquiriesAPI, visaAPI } from '../../services/api';
import { PageHead, PageState, Panel, Tabs, Tag } from '../leads/parts';
import { useRecord } from '../leads/useRecord';
import AlertForm from './AlertForm';
import VisaForm from './VisaForm';
import { AlertRow, DateBox, VisaTag } from './rows';
import { STATUS_TONES, appointmentsOf, documentsOf, isActive, matches, visaAlerts } from './visas';

const LIMIT = 200; // the most applications the server sends
const TABS = [{ id: 'overview', name: 'Overview' }, { id: 'applications', name: 'Applications' }, { id: 'appointments', name: 'Appointments' }, { id: 'alerts', name: 'Alerts' }];
const fetchDesk = () => Promise.all([visaAPI.list(), alertsAPI.list(), enquiriesAPI.list()])
  .then(([visas, alerts, leads]) => ({ visas: visas.data, alerts: visaAlerts(alerts.data), leads: leads.data }));

function Applications({ visas, empty }) {
  const navigate = useNavigate();
  if (!visas.length) return <div className="v16-empty">{empty}</div>;
  return (
    <table className="v16-table">
      <thead><tr>{['Client', 'Destination', 'Documents', 'Stage'].map(h => <th key={h} scope="col">{h}</th>)}<th><span className="sr-only">Open</span></th></tr></thead>
      <tbody>
        {visas.map(v => {
          const docs = documentsOf(v);
          const people = v.applicants?.length || 0;
          return (
            <tr key={v.id} onClick={() => navigate(`/app/visa/${v.id}`)}>
              <td className="who"><Link to={`/app/visa/${v.id}`} onClick={e => e.stopPropagation()}>{v.client_name}</Link><small>{people} applicant{people === 1 ? '' : 's'}</small></td>
              <td className="ref" data-label="Destination">{v.country}<small className="v16-under">{v.visa_type}</small></td>
              <td data-label="Documents">
                {docs.total ? <>{docs.received} / {docs.total}<progress className="v16-bar" max={docs.total} value={docs.received} aria-label={`${docs.received} of ${docs.total} documents received`} /></> : '—'}
              </td>
              <td data-label="Stage"><VisaTag status={v.status} /></td>
              <td className="go"><ChevronRight size={18} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Appointment = ({ item: { visa, day, past, today }, onEdit }) => (
  <div className="v16-item">
    <DateBox day={day} />
    <Link className="v16-item-text" to={`/app/visa/${visa.id}`}><b>{visa.client_name} · {visa.country}</b><small>{visa.visa_type}</small></Link>
    <Tag tone={past ? 'gray' : today ? 'gold' : 'blue'}>{past ? 'Past' : today ? 'Today' : 'Upcoming'}</Tag>
    {onEdit && <button type="button" className="v16-btn" onClick={() => onEdit(visa)}>Edit</button>}
  </div>
);

export default function VisaDesk() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(t => t.id === params.get('tab')) ? params.get('tab') : 'overview';
  const [text, setText] = useState('');
  const [stage, setStage] = useState('');
  const [dialog, setDialog] = useState(null); // 'alert', 'new' or an application to edit
  const navigate = useNavigate();
  const { data, status, reload, refresh } = useRecord(useCallback(fetchDesk, []));
  const appointments = useMemo(() => appointmentsOf(data?.visas || []), [data]);
  const go = (id) => { setText(''); setStage(''); setParams(id === 'overview' ? {} : { tab: id }); };
  const done = () => { setDialog(null); refresh(); };

  const head = (
    <PageHead title="Visa & Documents" hint="Applications, appointments and the documents still to collect">
      <button type="button" className="v16-btn" disabled={!data?.visas.length} onClick={() => setDialog('alert')}>Add alert</button>
      <button type="button" className="v16-btn primary" disabled={!data} onClick={() => setDialog('new')}><Plus size={18} />New application</button>
    </PageHead>
  );
  if (!data) return <div data-testid="v16-visa">{head}<PageState failed={status === 'failed'} onRetry={reload} /></div>;

  const { visas, alerts, leads } = data;
  const query = text.trim().toLowerCase();
  const upcoming = appointments.filter(a => !a.past);
  const waiting = visas.filter(v => isActive(v) && documentsOf(v).pending);
  const cards = [
    { name: 'Applications', count: visas.length, icon: FileText, tone: 'blue', to: 'applications' },
    { name: 'Upcoming appointments', count: upcoming.length, icon: CalendarDays, tone: 'violet', to: 'appointments' },
    { name: 'Submitted', count: visas.filter(v => v.status === 'Submitted').length, icon: FileCheck, tone: 'green', to: 'applications', stage: 'Submitted' },
    { name: 'Waiting for documents', count: waiting.length, icon: FileClock, tone: 'gold', to: 'alerts' },
    { name: 'Open alerts', count: alerts.length, icon: Bell, tone: 'red', to: 'alerts' },
  ];
  const search = (
    <input className="v16-input" type="search" placeholder="Search name or country" aria-label="Search name or country"
      value={text} onChange={e => setText(e.target.value)} />
  );
  const pendingRow = (v) => (
    <Link className="v16-item" key={v.id} to={`/app/visa/${v.id}?tab=documents`}>
      <span className="v16-item-text"><b>{v.client_name}</b><small>{documentsOf(v).pending} documents pending · {v.country}</small></span>
      <Tag tone="gold">Documents</Tag>
    </Link>
  );
  const foundAlerts = alerts.filter(a => matches(query, [a.linked_entity_name, a.message]));
  const foundWaiting = waiting.filter(v => matches(query, [v.client_name, v.country]));
  const foundDates = appointments.filter(({ visa: v }) => matches(query, [v.client_name, v.country]));

  return (
    <div data-testid="v16-visa">
      {head}
      <Tabs label="Visa desk" options={TABS} value={tab} onChange={go} />
      <div className="v16-stack v16-visa">
        {tab === 'overview' && (
          <>
            <div className="v16-counts">
              {cards.map(c => (
                <button type="button" key={c.name} className="v16-panel" onClick={() => { go(c.to); setStage(c.stage || ''); }}>
                  <span className={`v16-tile ${c.tone}`}><c.icon size={18} /></span><b>{c.count}</b><span>{c.name}</span>
                </button>
              ))}
            </div>
            <div className="v16-two">
              <Panel title="Appointment diary" action={<button type="button" className="v16-btn plain" onClick={() => go('appointments')}>View all</button>}>
                {upcoming.length ? <div>{upcoming.slice(0, 4).map(a => <Appointment key={a.visa.id} item={a} />)}</div> : <p className="v16-hint">No upcoming appointments.</p>}
              </Panel>
              <Panel title="Needs attention" action={<button type="button" className="v16-btn plain" onClick={() => go('alerts')}>View all</button>}>
                {alerts.length || waiting.length
                  ? <div>{alerts.slice(0, 3).map(a => <AlertRow key={a.id} alert={a} onDone={refresh} />)}{waiting.slice(0, 3).map(pendingRow)}</div>
                  : <p className="v16-hint">Nothing is waiting.</p>}
              </Panel>
            </div>
            <Panel title="Latest applications" action={<button type="button" className="v16-btn plain" onClick={() => go('applications')}>View all</button>}>
              <Applications visas={visas.slice(0, 8)} empty="No visa applications yet." />
            </Panel>
          </>
        )}
        {tab === 'applications' && (
          <Panel title="Applications">
            <div className="v16-search-row">
              {search}
              <select className="v16-input" aria-label="Stage" value={stage} onChange={e => setStage(e.target.value)}>
                <option value="">All stages</option>
                {Object.keys(STATUS_TONES).map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <Applications visas={visas.filter(v => (!stage || v.status === stage) && matches(query, [v.client_name, v.country, v.visa_type, ...(v.applicants || []).map(a => a.name)]))}
              empty={visas.length ? 'Nothing matches this search.' : 'No visa applications yet.'} />
            {visas.length >= LIMIT && <p className="v16-hint">Only the {LIMIT} newest applications are listed here.</p>}
          </Panel>
        )}
        {tab === 'appointments' && (
          <Panel title="Appointments">
            {search}
            {foundDates.length
              ? <div>{foundDates.map(a => <Appointment key={a.visa.id} item={a} onEdit={setDialog} />)}</div>
              : <div className="v16-empty">{query ? 'Nothing matches this search.' : 'No appointments yet. Add a date by editing an application.'}</div>}
          </Panel>
        )}
        {tab === 'alerts' && (
          <Panel title="Alerts">
            {search}
            {foundAlerts.length || foundWaiting.length
              ? <div>{foundAlerts.map(a => <AlertRow key={a.id} alert={a} onDone={refresh} />)}{foundWaiting.map(pendingRow)}</div>
              : <div className="v16-empty">{query ? 'Nothing matches this search.' : 'Nothing is waiting.'}</div>}
          </Panel>
        )}
      </div>
      {dialog === 'alert' && <AlertForm visas={visas} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog === 'new' && <VisaForm leads={leads} onClose={() => setDialog(null)} onSaved={v => navigate(`/app/visa/${v.id}`)} />}
      {dialog?.id && <VisaForm visa={dialog} leads={leads} onClose={() => setDialog(null)} onSaved={done} />}
    </div>
  );
}
