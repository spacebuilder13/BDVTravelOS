import React, { useRef, useState } from 'react';
import { ImagePlus, Sparkles, X } from 'lucide-react';
import { aiGenerateItinerary } from '../../services/plannerAPI';
import Modal from '../Modal';
import { Field } from '../leads/parts';

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve({ b64: reader.result.split(',')[1], mime: file.type, name: file.name });
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

/** Compass AI turns pasted text or a screenshot into days. Nothing is stored until the person saves. */
export default function BuildForm({ itinerary, onClose, onBuilt }) {
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef(null);
  const replaces = itinerary.days.some(d => d.blocks.length);
  const choose = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Choose a picture.'); return; }
    setError('');
    try { setImage(await readFile(file)); } catch { setError('Could not read this picture.'); }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() && !image) { setError('Paste some text or add a picture first.'); return; }
    setError('');
    setBusy(true);
    const { client_name = '', destination = '', start_date = '', end_date = '' } = itinerary;
    try {
      const result = await aiGenerateItinerary({
        text_input: text || null, image_b64: image?.b64 || null, image_mime_type: image?.mime || null,
        existing_meta: { client_name: client_name || '', destination: destination || '', start_date: start_date || '', end_date: end_date || '' },
      });
      if (result.success && result.itinerary) { onBuilt(result.itinerary); return; }
      setError('Compass AI could not build this. Try adding more detail.');
    } catch {
      setError('Compass AI could not be reached. Your text is still here, please try again.');
    }
    setBusy(false);
  };
  return (
    <Modal title="Build with Compass AI" onClose={onClose} data-testid="v16-build-form">
      <form onSubmit={submit} noValidate>
        <Field label="Quote, booking or trip notes"><textarea className="v16-input" rows={9} value={text} onChange={e => setText(e.target.value)} /></Field>
        <div className="v16-row v16-submit-row">
          <button type="button" className="v16-btn" onClick={() => picker.current.click()}><ImagePlus size={18} />{image ? 'Change picture' : 'Add a picture'}</button>
          {image && <span className="v16-file">{image.name}<button type="button" className="v16-btn plain" aria-label="Remove picture" onClick={() => setImage(null)}><X size={16} /></button></span>}
          <input ref={picker} type="file" accept="image/*" hidden onChange={choose} />
        </div>
        <p className="v16-hint">The text and picture are sent to the AI service. Leave out passport numbers and other private details.{replaces && ' The days it builds replace the ones in this itinerary, but nothing is stored until you save.'}</p>
        {error && <p className="v16-error" role="alert">{error}</p>}
        <div className="v16-row">
          <button type="button" className="v16-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="v16-btn primary" disabled={busy}><Sparkles size={18} />{busy ? 'Building…' : 'Build itinerary'}</button>
        </div>
      </form>
    </Modal>
  );
}
