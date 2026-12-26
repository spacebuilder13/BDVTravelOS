import React, { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { alertsAPI, enquiriesAPI, visaAPI } from '../../services/api';
import Modal from '../Modal';
import { firstWord, shortDate } from '../leads/format';
import { Facts, Field, PageHead, PageState, Panel, Tabs } from '../leads/parts';
import { useRecord } from '../leads/useRecord';
import WhatsAppForm from '../leads/WhatsAppForm';
import AlertForm from './AlertForm';
import Checklist from './Checklist';
import VisaForm from './VisaForm';
import { AlertRow, VisaTag } from './rows';
import { documentsOf, pendingOf, visaAlerts } from './visas';

const TABS = [{ id: 'tracker', name: 'Tracker' }, { id: 'documents', name: 'Documents' }, { id: 'alerts', name: 'Alerts' }];

/** Names only the documents still to collect. No passport or file details leave the app. */
function reminder(visa, user) {
  const people = (visa.applicants || []).map(a => ({ name: a.name, docs: pendingOf(a) })).filter(p => p.docs.length);
  const lists = people.map(p => [people.length > 1 && `*${p.name}*`, ...p.docs.map(d => `• ${d.doc_name}`)].filter(Boolean).join('\n'));
  const ask = lists.length ? `please share these documents for your ${visa.country} visa:\n\n${lists.join('\n\n')}` : `we have received all the documents for your ${visa.country} visa.`;
  return `Hello ${firstWord(visa.client_name)}, ${ask}\n\n${firstWord(user?.name)} · Blue Diamond Voyage`;
}

function AddApplicant({ visaId, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [passport, setPassport] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter the applicant’s name.'); return; }
    setError('');
    setSaving(true);
    try {
      await visaAPI.addApplicant(visaId, { name: name.trim(), passport_no: passport.trim() });
      toast.success('Applicant added');
      onSaved();
    } catch {
      setError('Could not add the applicant. Please try again.');
      setSaving(false);
    }
  };
  return (
    <Modal title="Add applicant" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Applicant"><input className="v16-input" value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Passport number"><input className="v16-input" autoComplete="off" value={passport} onChange={e => setPassport(e.target.value)} /></Field>
        </div>
        <p className="v16-hint">They start with the standard document list, which you can edit.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Adding…' : 'Add applicant'}</button>
        </div>
      </form>
    </Modal>
  );
}

function RemoveVisa({ visa, onClose, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      await visaAPI.delete(visa.id);
      toast.success('Application deleted');
      onRemoved();
    } catch {
      toast.error('Could not delete the application. Please try again.');
      setBusy(false);
    }
  };
  return (
    <Modal title="Delete this application?" onClose={onClose}>
      <p>This deletes the {visa.country} application for {visa.client_name}, with its applicants and document lists. It can’t be undone.</p>
      <div className="v16-row">
        <button type="button" className="v16-btn" onClick={onClose}>Keep it</button>
        <button type="button" className="v16-btn v16-danger" disabled={busy} onClick={remove}><Trash2 size={18} />Delete for good</button>
      </div>
    </Modal>
  );
}

export default function VisaPage() {
  const { visaId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(t => t.id === params.get('tab')) ? params.get('tab') : 'tracker';
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const { data, status, reload, refresh } = useRecord(useCallback(async () => {
    const [visa, alerts, leads] = await Promise.all([visaAPI.get(visaId), alertsAPI.list(), enquiriesAPI.list()]);
    return { visa: visa.data, alerts: visaAlerts(alerts.data).filter(a => a.linked_entity_id === visaId), leads: leads.data };
  }, [visaId]));
  const back = <Link className="v16-btn v16-start v16-noprint" to="/app/visa"><ArrowLeft size={18} />Visa desk</Link>;
  if (!data) {
    return (
      <div className="v16-stack">{back}
        {status === 'missing' ? <div className="v16-panel v16-empty">This application no longer exists.</div> : <PageState failed={status === 'failed'} onRetry={reload} />}
      </div>
    );
  }

  const { visa, alerts, leads } = data;
  const docs = documentsOf(visa);
  const people = visa.applicants || [];
  const lead = leads.find(l => l.id === visa.enquiry_id);
  const done = () => { close(); refresh(); };

  return (
    <div data-testid="v16-visa-page">
      {back}
      <PageHead title={visa.client_name} hint={[visa.country, visa.visa_type, `${people.length} applicant${people.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}>
        {lead && <Link className="v16-btn v16-noprint" to={`/app/crm/lead/${lead.id}`}>Open lead</Link>}
        <button type="button" className="v16-btn whatsapp v16-noprint" onClick={() => setDialog('whatsapp')}><MessageCircle size={18} />WhatsApp list</button>
        <button type="button" className="v16-btn v16-noprint" onClick={() => setDialog('edit')}><Pencil size={18} />Edit application</button>
        <button type="button" className="v16-btn primary v16-noprint" onClick={() => setDialog('alert')}><Plus size={18} />Alert</button>
      </PageHead>
      <div className="v16-noprint"><Tabs label="Application" options={TABS} value={tab} onChange={id => setParams(id === 'tracker' ? {} : { tab: id }, { replace: true })} /></div>
      <div className="v16-visa">
        {tab === 'tracker' && (
          <div className="v16-two">
            <Panel title="Application status" action={<VisaTag status={visa.status} />}>
              <Facts items={[['Appointment', shortDate(visa.appointment_date)], ['Submitted on', shortDate(visa.submission_date)], ['Created by', visa.created_by], ['Created on', shortDate(visa.created_at)]]} />
              <Facts items={[['Notes', visa.notes]]} />
            </Panel>
            <Panel title="Case summary">
              <Facts items={[['Documents pending', docs.pending], ['Documents received', `${docs.received} of ${docs.total}`], ['Applicants', people.map(a => a.name).filter(Boolean).join('\n')], ['Open alerts', alerts.length], ['Travel date', shortDate(lead?.travel_date)]]} />
              <button type="button" className="v16-btn plain v16-start" onClick={() => setDialog('delete')}><Trash2 size={18} />Delete application</button>
            </Panel>
          </div>
        )}
        {tab === 'documents' && (
          <div className="v16-stack">
            <div className="v16-row v16-noprint">
              <button type="button" className="v16-btn" onClick={() => setDialog('applicant')}><Plus size={18} />Add applicant</button>
              <button type="button" className="v16-btn" disabled={!people.length} onClick={() => window.print()}><Printer size={18} />Print list</button>
            </div>
            {people.map(a => <Checklist key={a.id} visaId={visa.id} applicant={a} onChanged={refresh} />)}
            {!people.length && <div className="v16-panel v16-empty">No applicants yet.</div>}
          </div>
        )}
        {tab === 'alerts' && (
          <Panel title="Alerts">
            {alerts.length ? <div>{alerts.map(a => <AlertRow key={a.id} alert={a} onDone={refresh} />)}</div> : <p className="v16-hint">No open alerts for this application.</p>}
          </Panel>
        )}
      </div>
      {dialog === 'whatsapp' && <WhatsAppForm name={visa.client_name} phone={lead?.phone} destination={`${visa.country} visa`} text={reminder(visa, user)} onClose={close} />}
      {dialog === 'edit' && <VisaForm visa={visa} leads={leads} onClose={close} onSaved={done} />}
      {dialog === 'alert' && <AlertForm visa={visa} onClose={close} onSaved={done} />}
      {dialog === 'applicant' && <AddApplicant visaId={visa.id} onClose={close} onSaved={done} />}
      {dialog === 'delete' && <RemoveVisa visa={visa} onClose={close} onRemoved={() => navigate('/app/visa', { replace: true })} />}
    </div>
  );
}
