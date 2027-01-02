import React, { useRef, useState } from 'react';
import { ExternalLink, Pencil, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { uploadsAPI, visaAPI } from '../../services/api';
import { fileLink } from '../../services/fileLinks';
import Modal from '../Modal';
import { masked } from '../leads/format';
import { Field, Panel } from '../leads/parts';
import { DOC_STATUSES, pendingOf } from './visas';

function Doc({ doc, busy, onStatus, onFile }) {
  const picker = useRef(null);
  return (
    <li className="v16-item">
      <span className="v16-item-text"><b>{doc.doc_name}</b>{doc.file_name && <small>{doc.file_name}</small>}</span>
      <span className="v16-doc-tools">
        {doc.file_url && <a className="v16-btn plain" href={fileLink(doc.file_url)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${doc.doc_name}`} title="Open file"><ExternalLink size={18} /></a>}
        <button type="button" className="v16-btn plain" disabled={busy} aria-label={`${doc.file_url ? 'Replace' : 'Upload'} ${doc.doc_name}`} title={doc.file_url ? 'Replace file' : 'Upload file'} onClick={() => picker.current.click()}><Upload size={18} /></button>
        <input ref={picker} type="file" hidden accept=".png,.jpg,.jpeg,.webp,.pdf" onChange={e => { const file = e.target.files[0]; e.target.value = ''; if (file) onFile(doc, file); }} />
        <select className="v16-input" disabled={busy} aria-label={`Status of ${doc.doc_name}`} value={doc.status || 'pending'} onChange={e => onStatus(doc, e.target.value)}>
          {DOC_STATUSES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </span>
    </li>
  );
}

function EditList({ visaId, applicant, onClose, onSaved }) {
  const [name, setName] = useState(applicant.name || '');
  const [passport, setPassport] = useState(applicant.passport_no || '');
  const [docs, setDocs] = useState(applicant.checklist || []);
  const [extra, setExtra] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const add = () => {
    const text = extra.trim();
    if (!text) return;
    setDocs(d => [...d, { id: crypto.randomUUID(), doc_name: text, status: 'pending', file_id: null, file_url: null, file_name: null }]);
    setExtra('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter the applicant’s name.'); return; }
    if (extra.trim()) { setError('Press Add to put the new document on the list, or clear it.'); return; }
    setError('');
    setSaving(true);
    try {
      // The server replaces the whole applicant, so start from its newest copy and change only what was edited here.
      const latest = (await visaAPI.get(visaId)).data.applicants.find(a => a.id === applicant.id);
      if (!latest) { setError('Someone removed this applicant. Close this window and reload the page.'); setSaving(false); return; }
      const before = new Set((applicant.checklist || []).map(d => d.id));
      const kept = new Set(docs.map(d => d.id));
      const checklist = [
        ...(latest.checklist || []).filter(d => kept.has(d.id) || !before.has(d.id) || d.file_url),
        ...docs.filter(d => !before.has(d.id)),
      ];
      await visaAPI.updateApplicant(visaId, applicant.id, { ...latest, name: name.trim(), passport_no: passport.trim(), checklist });
      toast.success('Applicant saved');
      onSaved();
    } catch {
      setError('Could not save. Your entries are still here, please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit applicant and list" onClose={onClose} data-testid="v16-visa-list">
      <form onSubmit={submit} noValidate>
        <div className="v16-fields two">
          <Field label="Applicant"><input className="v16-input" value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Passport number"><input className="v16-input" autoComplete="off" value={passport} onChange={e => setPassport(e.target.value)} /></Field>
        </div>
        <ul className="v16-doclist">
          {docs.map(d => (
            <li className="v16-item" key={d.id}>
              <span className="v16-item-text">{d.doc_name}{d.file_url && <small>Has a file, so it stays on the list</small>}</span>
              {!d.file_url && <button type="button" className="v16-btn plain" aria-label={`Remove ${d.doc_name}`} title="Remove" onClick={() => setDocs(all => all.filter(x => x.id !== d.id))}><Trash2 size={18} /></button>}
            </li>
          ))}
        </ul>
        <div className="v16-row">
          <input className="v16-input" aria-label="New document" placeholder="Add a document" value={extra} onChange={e => setExtra(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
          <button type="button" className="v16-btn" onClick={add}>Add</button>
        </div>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

/** One applicant's documents. Files go to the same place as before, so older uploads still open. */
export default function Checklist({ visaId, applicant, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const change = async (work, done) => {
    setBusy(true);
    try {
      await work();
      toast.success(done);
    } catch {
      toast.error('Could not save the change. Please try again.');
    }
    // Always read back what is stored, also after a failure.
    await onChanged();
    setBusy(false);
  };
  const setStatus = (doc, status) => change(() => visaAPI.updateChecklistItem(visaId, applicant.id, doc.id, { status }), 'Document updated');
  const upload = (doc, file) => change(async () => {
    const { data } = await uploadsAPI.upload('visa', applicant.id, file);
    await visaAPI.updateChecklistItem(visaId, applicant.id, doc.id, { status: 'uploaded', file_id: data.id, file_url: data.file_url, file_name: data.original_name });
  }, 'File uploaded');
  const docs = applicant.checklist || [];
  const pending = pendingOf(applicant).length;

  return (
    <Panel title={applicant.name || 'Unnamed applicant'} data-applicant={applicant.id}
      action={<button type="button" className="v16-btn" disabled={busy} onClick={() => setEditing(true)}><Pencil size={16} />Edit list</button>}>
      <p className="v16-hint">{pending ? `${pending} of ${docs.length} still to collect` : docs.length ? 'All documents received' : 'No documents on this list yet'}<span className="v16-noprint"> · Passport {masked(applicant.passport_no)}</span></p>
      <ul className="v16-doclist">
        {docs.map(d => <Doc key={d.id} doc={d} busy={busy} onStatus={setStatus} onFile={upload} />)}
      </ul>
      {editing && <EditList visaId={visaId} applicant={applicant} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged(); }} />}
    </Panel>
  );
}
