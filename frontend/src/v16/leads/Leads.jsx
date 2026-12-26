import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Download, Plus } from 'lucide-react';
import { LEAD_STAGES } from '../../constants/stages';
import { clientsAPI, enquiriesAPI, quotesAPI } from '../../services/api';
import EnquiryForm from './EnquiryForm';
import { advisorOf, csvCell, firstWord, followUp, initials, monthKey, monthName, party, shortDate } from './format';
import { PageHead, PageState, StageTag, Tabs } from './parts';

const STAGES = LEAD_STAGES.map(s => s.id);
const VIEWS = [{ id: 'leads', name: 'Leads' }, { id: 'clients', name: 'Clients' }];

function download(rows) {
  const head = ['Traveller', 'Destination', 'Departure', 'Party', 'Quote', 'Advisor', 'Follow-up', 'Stage'];
  const lines = rows.map(r => [
    r.name, r.lead?.destination, r.lead?.travel_date, r.lead && party(r.lead), r.quote?.quote_no,
    advisorOf(r.lead), r.lead?.followup_at, r.lead?.pipeline_stage,
  ]);
  const csv = [head, ...lines].map(l => l.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: 'leads-and-clients.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Newest first, as the server sends them, so the first match is the latest. */
const firstBy = (list, key) => list.reduce((map, x) => {
  if (x[key] && !map.has(x[key])) map.set(x[key], x);
  return map;
}, new Map());

export default function Leads() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState('');
  const [advisor, setAdvisor] = useState('');
  const [month, setMonth] = useState('');
  const [stage, setStage] = useState('');
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const { state: request, pathname } = useLocation();
  const view = params.get('view') === 'clients' ? 'clients' : 'leads';

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([enquiriesAPI.list(), clientsAPI.list(), quotesAPI.list()])
      .then(([leads, clients, quotes]) => setData({ leads: leads.data, clients: clients.data, quotes: quotes.data }))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  // Search can start a new enquiry from any page.
  useEffect(() => {
    if (!request?.newEnquiry) return;
    setAdding(true);
    navigate(pathname, { replace: true }); // so a reload doesn't open it again
  }, [request, pathname, navigate]);

  const rows = useMemo(() => {
    if (!data) return [];
    const quoteByLead = firstBy(data.quotes, 'enquiry_id');
    if (view === 'leads') {
      return data.leads.map(lead => ({
        id: lead.id, name: lead.client_name, lead, quote: quoteByLead.get(lead.id), to: `/app/crm/lead/${lead.id}`,
      }));
    }
    const leadByClient = firstBy(data.leads, 'client_id');
    const quoteByClient = firstBy(data.quotes, 'client_id');
    return data.clients.map(c => {
      const lead = leadByClient.get(c.id);
      return {
        id: c.id, name: c.full_name, contact: c.phone || c.email, lead, to: `/app/crm/client/${c.id}`,
        quote: (lead && quoteByLead.get(lead.id)) || quoteByClient.get(c.id),
      };
    });
  }, [data, view]);

  const query = text.trim().toLowerCase();
  const beforeStage = rows.filter(r => (
    (!query || [r.name, r.lead?.destination, r.quote?.quote_no, r.contact, r.lead?.phone, r.lead?.email]
      .some(v => v?.toLowerCase().includes(query)))
    && (!advisor || advisorOf(r.lead) === advisor)
    && (!month || monthKey(r.lead?.travel_date) === month)
  ));
  const shown = beforeStage.filter(r => !stage || r.lead?.pipeline_stage === stage);
  const advisors = [...new Set(rows.map(r => advisorOf(r.lead)).filter(Boolean))].sort();
  const months = [...new Set(rows.map(r => monthKey(r.lead?.travel_date)).filter(Boolean))].sort();
  const filtered = query || advisor || month || stage;
  const clear = () => { setText(''); setAdvisor(''); setMonth(''); setStage(''); };
  const switchView = (id) => { clear(); setParams(id === 'clients' ? { view: id } : {}, { replace: true }); };

  return (
    <div data-testid="v16-leads">
      <PageHead title="Leads & Clients" hint="Enquiries, follow-ups and traveller profiles">
        <button type="button" className="v16-btn" disabled={!shown.length} onClick={() => download(shown)}><Download size={18} />Export</button>
        <button type="button" className="v16-btn primary" onClick={() => setAdding(true)}><Plus size={18} />New enquiry</button>
      </PageHead>
      {!data ? <PageState failed={failed} onRetry={load} /> : (
        <section className="v16-panel v16-card">
          <div className="v16-filters">
            <Tabs label="Show" options={VIEWS} value={view} onChange={switchView} />
            <input className="v16-input" type="search" placeholder="Search client, destination or quote"
              aria-label="Search client, destination or quote" value={text} onChange={e => setText(e.target.value)} />
            <select className="v16-input" aria-label="Advisor" value={advisor} onChange={e => setAdvisor(e.target.value)}>
              <option value="">Any advisor</option>
              {advisors.map(a => <option key={a}>{a}</option>)}
            </select>
            <select className="v16-input" aria-label="Travel month" value={month} onChange={e => setMonth(e.target.value)}>
              <option value="">Travel month</option>
              {months.map(m => <option key={m} value={m}>{monthName(m)}</option>)}
            </select>
          </div>
          <Tabs label="Stage" value={stage} onChange={setStage}
            options={[{ id: '', name: `All ${beforeStage.length}` }, ...STAGES.map(id => ({ id }))]} />
          {shown.length ? (
            <table className="v16-table">
              <thead><tr>{['Traveller', 'Departure', 'Party', 'Quote', 'Advisor', 'Follow-up', 'Stage', ''].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {shown.map(({ id, name, lead, quote, contact, to }) => {
                  const next = followUp(lead);
                  return (
                    <tr key={id} onClick={() => navigate(to)}>
                      <td className="who">
                        <div>
                          <span className="v16-avatar">{initials(name)}</span>
                          <span><Link to={to} onClick={e => e.stopPropagation()}>{name}</Link><small>{lead?.destination || contact || '—'}</small></span>
                        </div>
                      </td>
                      <td data-label="Departure">{shortDate(lead?.travel_date)}</td>
                      <td data-label="Party">{lead ? party(lead) : '—'}</td>
                      <td data-label="Quote">{quote?.quote_no || '—'}</td>
                      <td data-label="Advisor">{firstWord(advisorOf(lead)) || '—'}</td>
                      <td data-label="Follow-up" className={next.overdue ? 'late' : ''}>{next.text}{next.overdue && <span className="sr-only"> overdue</span>}</td>
                      <td data-label="Stage"><StageTag stage={lead?.pipeline_stage} /></td>
                      <td className="go"><ChevronRight size={18} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="v16-empty">
              {filtered ? 'Nothing matches these filters.' : `No ${view} yet.`}
              {filtered && <button type="button" className="v16-btn" onClick={clear}>Clear filters</button>}
            </div>
          )}
        </section>
      )}
      {adding && <EnquiryForm onClose={() => setAdding(false)} onSaved={lead => navigate(`/app/crm/lead/${lead.id}`)} />}
    </div>
  );
}
