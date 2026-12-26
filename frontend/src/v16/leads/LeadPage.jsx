import React, { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUpRight, BookOpen, Check, Eye, EyeOff, FileCheck, FileText, MessageCircle, MessageSquare, Pencil, Phone, Plus, UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { LostLeadModal } from '../../components/crm/LostLeadModal';
import { QuoteBuilderModal } from '../../components/quotes/QuoteBuilderModal';
import { ROLES } from '../../constants/roles';
import { LEAD_STAGES } from '../../constants/stages';
import { useAuth } from '../../contexts/AuthContext';
import { enquiriesAPI, itineraryAPI, quotesAPI, visaAPI } from '../../services/api';
import { canOpen } from '../navigation';
import EnquiryForm from './EnquiryForm';
import LinkClient from './LinkClient';
import NoteBox from './NoteBox';
import WhatsAppForm from './WhatsAppForm';
import { advisorOf, dateTime, followUp, inputDateTime, masked, nights, shortDate } from './format';
import { Facts, Item, PageHead, PageState, Panel, Tabs } from './parts';
import { useRecord } from './useRecord';

export default function LeadPage() {
  const { leadId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null);
  const [showPhone, setShowPhone] = useState(false);
  const [busy, setBusy] = useState(false);

  const fetcher = useCallback(async () => {
    const [lead, quotes, itineraries, visas, notes] = await Promise.all([
      enquiriesAPI.get(leadId), quotesAPI.list({ enquiry_id: leadId }), itineraryAPI.list({ enquiry_id: leadId }),
      visaAPI.list(leadId), enquiriesAPI.getNotes(leadId),
    ]);
    return { lead: lead.data, quotes: quotes.data, itineraries: itineraries.data, visas: visas.data, notes: notes.data };
  }, [leadId]);
  const { data, status, update, reload } = useRecord(fetcher);
  if (!data) return <PageState failed={status === 'failed'} missing={status === 'missing'} onRetry={reload} />;

  const { lead, quotes, itineraries, visas, notes } = data;
  const close = () => setDialog(null);
  const saved = (next) => { update({ lead: next }); close(); };
  const change = async (request, done) => {
    setBusy(true);
    try {
      const res = await request();
      update({ lead: res.data });
      toast.success(done);
      return true;
    } catch {
      toast.error('Could not save the change. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const setStage = (stage) => {
    if (stage === lead.pipeline_stage) return;
    if (stage === 'Lost') setDialog('lost');
    else change(() => enquiriesAPI.updateStage(lead.id, stage), `Stage changed to ${stage}`);
  };
  const markLost = async (reason, why) => {
    if (await change(() => enquiriesAPI.markLost(lead.id, reason, why), 'Marked as lost')) close();
  };
  const setFollowUp = (e) => {
    const value = e.target.value ? new Date(e.target.value).toISOString() : null;
    change(() => enquiriesAPI.updateFollowup(lead.id, value), value ? 'Follow-up saved' : 'Follow-up cleared');
  };

  const quote = quotes[0];
  const next = followUp(lead);
  const mayPlan = canOpen(ROLES.planner, user?.role);

  return (
    <div data-testid="v16-lead">
      <PageHead crumb={quote?.quote_no || lead.client_name} title={lead.client_name}
        hint={[lead.destination, lead.travel_date && shortDate(lead.travel_date), advisorOf(lead) ? `Advisor ${advisorOf(lead)}` : 'No advisor yet'].filter(Boolean).join(' · ')}>
        <button type="button" className="v16-btn whatsapp" onClick={() => setDialog('whatsapp')}><MessageCircle size={18} />WhatsApp</button>
        {lead.client_id
          ? <button type="button" className="v16-btn" onClick={() => navigate(`/app/crm/client/${lead.client_id}`)}><UserRound size={18} />Client profile</button>
          : <button type="button" className="v16-btn" onClick={() => setDialog('link')}><UserRound size={18} />Link client</button>}
        {quote
          ? <button type="button" className="v16-btn primary" onClick={() => navigate('/app/quotations', { state: { openQuoteId: quote.id } })}><ArrowUpRight size={18} />Open quote</button>
          : <button type="button" className="v16-btn primary" onClick={() => setDialog('quote')}><Plus size={18} />New quote</button>}
      </PageHead>

      <section className="v16-panel v16-card v16-stage">
        <span className="v16-section">Stage</span>
        <Tabs label="Stage" options={LEAD_STAGES.map(s => ({ id: s.id }))} value={lead.pipeline_stage} onChange={setStage} disabled={busy} />
      </section>

      <div className="v16-two">
        <Panel title="Enquiry details" action={<button type="button" className="v16-btn" onClick={() => setDialog('edit')}><Pencil size={16} />Edit</button>}>
          <Facts items={[
            ['Client name', lead.client_name],
            ['Phone', lead.phone && (
              <button type="button" className="v16-reveal" onClick={() => setShowPhone(s => !s)} aria-label={showPhone ? 'Hide phone number' : 'Show phone number'}>
                {showPhone ? lead.phone : masked(lead.phone)}{showPhone ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            )],
            ['Email', lead.email], ['Destination', lead.destination],
            ['Travel date', shortDate(lead.travel_date)], ['Nights', nights(lead)],
            ['Adults', lead.pax_adults], ['Children', lead.pax_children],
            ['Budget ₹', lead.budget], ['Advisor', advisorOf(lead)],
            ['Source', lead.source], ['Purpose', lead.travel_type],
            ['Service', lead.service_type], ['Notes', lead.notes],
            ...(lead.pipeline_stage === 'Lost' ? [['Lost because', [lead.lost_reason, lead.lost_notes].filter(Boolean).join(' · ')]] : []),
          ]} />
          {!lead.client_id && (
            <button type="button" className="v16-btn active v16-start" onClick={() => setDialog('convert')}><Check size={18} />Convert to client</button>
          )}
        </Panel>

        <div className="v16-stack">
          <Panel title="Linked records" action={quote && <button type="button" className="v16-btn" onClick={() => setDialog('quote')}><Plus size={16} />New quote</button>}>
            {quotes.map(q => <Item key={q.id} icon={FileText} title={q.destination || 'Quote'} hint={`${q.quote_no} · ${q.status || 'Draft'}`} to="/app/quotations" state={{ openQuoteId: q.id }} />)}
            {itineraries.map(i => <Item key={i.id} icon={BookOpen} tone="gold" title={i.title || 'Itinerary'} hint="Itinerary" to={mayPlan ? `/app/itinerary?id=${i.id}` : undefined} />)}
            {visas.map(v => <Item key={v.id} icon={FileCheck} tone="violet" title={`Visa · ${v.country}`} hint={[v.visa_type, v.status].filter(Boolean).join(' · ')} to={`/app/visa/${v.id}`} />)}
            {!quotes.length && !itineraries.length && !visas.length && <p className="v16-hint">Nothing is linked to this enquiry yet.</p>}
          </Panel>

          <Panel title="Activity">
            <Item icon={Phone} tone={next.overdue ? 'red' : 'blue'} title={next.overdue ? 'Follow-up overdue' : 'Next follow-up'} hint={lead.followup_at ? dateTime(lead.followup_at) : 'Not planned'}>
              <button type="button" className="v16-btn" onClick={() => setDialog('whatsapp')}>Message</button>
            </Item>
            <label className="v16-field"><span>Change follow-up</span>
              <input key={lead.followup_at || 'none'} className="v16-input" type="datetime-local" defaultValue={inputDateTime(lead.followup_at)}
                onBlur={e => e.target.value !== inputDateTime(lead.followup_at) && setFollowUp(e)} />
            </label>
            <NoteBox save={t => enquiriesAPI.addNote(lead.id, t)} onSaved={n => update({ notes: [n, ...notes] })} />
            {notes.map(n => <Item key={n.id} icon={MessageSquare} title={n.note} hint={`${dateTime(n.created_at)} · ${n.author_name}`} />)}
            {quotes.map(q => <Item key={q.id} icon={FileText} title="Quote created" hint={`${shortDate(q.created_at)} · ${q.quote_no}`} />)}
            <Item icon={Plus} tone="green" title="Enquiry added" hint={[shortDate(lead.created_at), lead.created_by].filter(Boolean).join(' · ')} />
          </Panel>
        </div>
      </div>

      {dialog === 'edit' && <EnquiryForm lead={lead} onClose={close} onSaved={saved} />}
      {dialog === 'whatsapp' && <WhatsAppForm name={lead.client_name} phone={lead.phone} destination={lead.destination} stage={lead.pipeline_stage} onClose={close} />}
      {(dialog === 'link' || dialog === 'convert') && <LinkClient lead={lead} convert={dialog === 'convert'} onClose={close} onLinked={saved} />}
      {dialog === 'lost' && <LostLeadModal open lead={lead} onClose={close} onConfirm={markLost} />}
      <QuoteBuilderModal open={dialog === 'quote'} editQuote={null} initFromLead={lead} onClose={close}
        onSaved={q => { update({ quotes: [q, ...quotes] }); toast.success(`Quote ${q.quote_no} created`); }} />
    </div>
  );
}
