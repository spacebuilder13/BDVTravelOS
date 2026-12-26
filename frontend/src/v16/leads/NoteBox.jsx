import React, { useState } from 'react';
import { toast } from 'sonner';

export default function NoteBox({ save, onSaved }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await save(text.trim());
      setText('');
      onSaved(res.data);
    } catch {
      toast.error('Could not save the note. Please try again.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="v16-row v16-note" onSubmit={submit}>
      <input className="v16-input" placeholder="Add a note" aria-label="Add a note" value={text} onChange={e => setText(e.target.value)} />
      <button type="submit" className="v16-btn" disabled={saving || !text.trim()}>Add</button>
    </form>
  );
}
