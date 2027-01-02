import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { uploadsAPI } from '../../services/api';
import { fileLink } from '../../services/fileLinks';

export default function Photo({ blockId, url, onChange }) {
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) { setError('Choose a picture under 8 MB.'); return; }
    setError('');
    setBusy(true);
    try {
      onChange((await uploadsAPI.upload('itinerary_blocks', blockId, file)).data.file_url);
    } catch {
      setError('Could not upload the picture. Please try again.');
    }
    setBusy(false);
  };
  return (
    <div className="v16-photo">
      {url && <img src={fileLink(url)} alt="Shown in the PDF" />}
      <div className="v16-row">
        <button type="button" className="v16-btn" disabled={busy} onClick={() => picker.current.click()}><ImagePlus size={18} />{busy ? 'Uploading…' : url ? 'Change photo' : 'Add photo'}</button>
        {url && <button type="button" className="v16-btn plain" onClick={() => onChange('')}><Trash2 size={18} />Remove photo</button>}
      </div>
      <input ref={picker} type="file" accept="image/*" hidden onChange={upload} />
      {error && <p className="v16-error" role="alert">{error}</p>}
    </div>
  );
}
