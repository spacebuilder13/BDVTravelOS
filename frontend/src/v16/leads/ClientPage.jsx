import React, { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen, BriefcaseBusiness, CalendarDays, Download, Eye, EyeOff, FileText, Mail, MessageCircle, MessageSquare, Pencil, Phone, Plus, Upload,
} from 'lucide-react';
import { differenceInDays, isValid, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { ClientDocumentsPanel, DOC_CATEGORIES } from '../../components/crm/ClientDocumentsPanel';
import { QuoteBuilderModal } from '../../components/quotes/QuoteBuilderModal';
import { ROLES } from '../../constants/roles';
import { useAuth } from '../../contexts/AuthContext';
import { clientDocumentsAPI, clientsAPI, itineraryAPI, quotesAPI } from '../../services/api';
import { fileLink } from '../../services/fileLinks';
import Modal from '../Modal';
import { canOpen } from '../navigation';
import ClientForm from './ClientForm';
import NoteBox from './NoteBox';
import WhatsAppForm from './WhatsAppForm';
import { advisorOf, dateTime, followUp, isOpen, masked, shortDate } from './format';
import { Facts, Item, PageHead, PageState, Panel, StageTag, Tag } from './parts';
import { useRecord } from './useRecord';

/** Many countries want six months left on a passport. */
function passportWarning(expiry) {
  const d = expiry ? parseISO(expiry) : null;
  if (!d || !isValid(d)) return null;
  const days = differenceInDays(d, new Date());
  if (days < 0) return 'Passport has expired';
  return days < 183 ? 'Check validity before ticketing' : null;
}

const categoryName = (key) => DOC_CATEGORIES.find(c => c.key === key)?.label || 'Document';

export default function ClientPage() {
  const { clientId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null);
  const [show, setShow] = useState(false);

  const fetcher = useCallback(async () => {
    const [client, leads, quotes, itineraries, files, notes] = await Promise.all([
      clientsAPI.get(clientId), clientsAPI.getEnquiries(clientId), quotesAPI.list({ client_id: clientId }),
      itineraryAPI.list({ client_id: clientId }), clientDocumentsAPI.list(clientId), clientsAPI.getNotes(clientId),
    ]);
    return {
      client: client.data, leads: leads.data, quotes: quotes.data, itineraries: itineraries.data, files: files.data, notes: notes.data,
    };
  }, [clientId]);
  const { data, status, update, reload } = useRecord(fetcher);
  if (!data) return <PageState failed={status === 'failed'} missing={status === 'missing'} onRetry={reload} />;

  const { client, leads, quotes, itineraries, files, notes } = data;
  const close = () => setDialog(null);
  const closeDocuments = () => {
    close();
    clientDocumentsAPI.list(clientId).then(r => update({ files: r.data })).catch(() => toast.error('Could not refresh the documents.'));
  };
  const lead = leads.find(isOpen) || leads[0];
  const next = followUp(lead);
  const warning = passportWarning(client.passport_expiry);
  const vault = client.document_vault || [];
  const openQuote = (q) => navigate('/app/quotations', { state: { openQuoteId: q.id } });
  const newQuoteFrom = lead
    ? { ...lead, client_id: client.id }
    : { client_id: client.id, client_name: client.full_name, phone: client.phone, email: client.email };

  return (
    <div data-testid="v16-client">
      <PageHead crumb={client.full_name} title={client.full_name} hint={['Client profile', lead?.destination].filter(Boolean).join(' · ')}>
        <button type="button" className="v16-btn whatsapp" onClick={() => setDialog('whatsapp')}><MessageCircle size={18} />WhatsApp</button>
        <button type="button" className="v16-btn" onClick={() => setDialog('edit')}><Pencil size={18} />Edit profile</button>
        <button type="button" className="v16-btn primary" onClick={() => setDialog('quote')}><Plus size={18} />New quote</button>
      </PageHead>

      <div className="v16-two">
        <Panel title="Passport & identity" action={(
          <button type="button" className="v16-btn plain" onClick={() => setShow(s => !s)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}{show ? 'Hide' : 'Show'}</button>
        )}>
          <Facts items={[
            ['Passport', show ? client.passport_no : masked(client.passport_no)], ['Nationality', client.nationality],
            ['Date of birth', show || !client.dob ? shortDate(client.dob) : `•• •• ${client.dob.slice(0, 4)}`], ['Expiry', shortDate(client.passport_expiry)],
          ]} />
          {warning && <Tag tone="red">{warning}</Tag>}
        </Panel>

        <Panel title="Travel preferences">
          <Facts items={[
            ['Seat', client.seat_preference], ['Meal', client.meal_preference], ['Hotel', client.hotel_rating], ['Address', client.address],
          ]} />
        </Panel>

        <Panel title="Trips & quotes">
          {leads.map(l => (
            <Item key={l.id} icon={BriefcaseBusiness} title={l.destination} hint={shortDate(l.travel_date)} to={`/app/crm/lead/${l.id}`}><StageTag stage={l.pipeline_stage} /></Item>
          ))}
          {quotes.map(q => <Item key={q.id} icon={FileText} tone="gold" title={q.destination || 'Quote'} hint={`${q.quote_no} · ${q.status || 'Draft'}`} to="/app/quotations" state={{ openQuoteId: q.id }} />)}
          {itineraries.map(i => <Item key={i.id} icon={BookOpen} tone="green" title={i.title || 'Itinerary'} hint="Itinerary" to={canOpen(ROLES.planner, user?.role) ? `/app/itinerary?id=${i.id}` : undefined} />)}
          {!leads.length && !quotes.length && !itineraries.length && <p className="v16-hint">No trips or quotes yet.</p>}
        </Panel>

        <Panel title="Client documents" action={<button type="button" className="v16-btn" onClick={() => setDialog('documents')}><Upload size={16} />Upload</button>}>
          {files.map(f => (
            <Item key={f.id} icon={FileText} title={f.original_name} hint={`${categoryName(f.category)} · ${shortDate(f.uploaded_at)}`}>
              <a className="v16-btn plain" href={fileLink(f.file_url)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${f.original_name}`}><Download size={18} /></a>
            </Item>
          ))}
          {vault.map(d => (
            <Item key={d.id} icon={FileText} title={d.title} hint={[d.doc_type, shortDate(d.added_at)].filter(Boolean).join(' · ')}>
              {d.image_data && <a className="v16-btn plain" href={d.image_data} download={d.title} aria-label={`Download ${d.title}`}><Download size={18} /></a>}
            </Item>
          ))}
          {!files.length && !vault.length && <p className="v16-hint">No documents yet.</p>}
        </Panel>

        <Panel title="Contact & notes">
          <Item icon={Phone} title={show ? client.phone || '—' : masked(client.phone)} hint="Primary number" />
          <Item icon={Mail} title={client.email || '—'} hint="Email" />
          {client.notes && <Item icon={MessageSquare} title={client.notes} hint="Profile note" />}
          <NoteBox save={t => clientsAPI.addNote(client.id, t)} onSaved={n => update({ notes: [n, ...notes] })} />
          {notes.map(n => <Item key={n.id} icon={MessageSquare} title={n.note} hint={`${dateTime(n.created_at)} · ${n.author_name}`} />)}
        </Panel>

        <Panel title="Advisor handover" action={advisorOf(lead) && <Tag>{advisorOf(lead)}</Tag>}>
          {lead ? (
            <Item icon={CalendarDays} tone={next.overdue ? 'red' : 'blue'} title={next.overdue ? 'Follow-up overdue' : 'Next follow-up'}
              hint={lead.followup_at ? `${lead.destination} · ${next.text}` : 'Not planned'} to={`/app/crm/lead/${lead.id}`} />
          ) : <p className="v16-hint">No enquiry is linked to this client.</p>}
          <div className="v16-row">
            {quotes[0] && <button type="button" className="v16-btn active" onClick={() => openQuote(quotes[0])}><FileText size={18} />Review quote</button>}
            {lead && <button type="button" className="v16-btn" onClick={() => navigate(`/app/crm/lead/${lead.id}`)}>View enquiry</button>}
          </div>
        </Panel>
      </div>

      {dialog === 'edit' && <ClientForm client={client} onClose={close} onSaved={c => { update({ client: c }); close(); }} />}
      {dialog === 'whatsapp' && <WhatsAppForm name={client.full_name} phone={client.phone} destination={lead?.destination} stage={lead?.pipeline_stage} onClose={close} />}
      {dialog === 'documents' && <Modal title="Client documents" onClose={closeDocuments}><ClientDocumentsPanel clientId={client.id} /></Modal>}
      <QuoteBuilderModal open={dialog === 'quote'} editQuote={null} initFromLead={newQuoteFrom} onClose={close}
        onSaved={q => { update({ quotes: [q, ...quotes] }); toast.success(`Quote ${q.quote_no} created`); }} />
    </div>
  );
}
