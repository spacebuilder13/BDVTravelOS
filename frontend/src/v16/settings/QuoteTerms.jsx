import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getQuoteTerms, updateQuoteTerms } from '../../services/plannerAPI';
import { Field, PageState, Panel } from '../leads/parts';
import { useRecord } from '../leads/useRecord';

/** Only the text is offered here. Nothing reads the template's other stored fields yet. */
export default function QuoteTerms() {
  const { data, status, update, reload } = useRecord(getQuoteTerms);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (data) setText(data.terms_and_conditions || ''); }, [data]);
  if (!data) return <PageState failed={status === 'failed'} onRetry={reload} />;
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      update(await updateQuoteTerms({ terms_and_conditions: text }));
      toast.success('Quote terms saved');
    } catch {
      setError('Could not save. Your text is still here, please try again.');
    }
    setSaving(false);
  };
  return (
    <Panel title="Quote terms">
      <form onSubmit={submit}>
        <Field label="Terms and conditions"><textarea className="v16-input" rows={14} value={text} onChange={e => setText(e.target.value)} /></Field>
        <p className="v16-hint">New quotes made in the Trip Planner start with this text.</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <button type="submit" className="v16-btn primary v16-submit-row" disabled={saving || text === (data.terms_and_conditions || '')}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Panel>
  );
}
