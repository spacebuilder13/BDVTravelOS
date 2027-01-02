import React, { useState } from 'react';
import { toast } from 'sonner';
import { alertsAPI } from '../../services/api';
import { show } from '../dashboard/days';
import { dateTime } from '../leads/format';
import { Tag } from '../leads/parts';
import { STATUS_TONES } from './visas';

export const VisaTag = ({ status }) => <Tag tone={STATUS_TONES[status]}>{status || 'No stage'}</Tag>;

export const DateBox = ({ day }) => <time className="v16-datebox" dateTime={day}><b>{show(day, 'd MMM')}</b>{show(day, 'yyyy')}</time>;

export function AlertRow({ alert, onDone }) {
  const [busy, setBusy] = useState(false);
  const late = new Date(alert.due_at) < new Date();
  const resolve = async () => {
    setBusy(true);
    try {
      await alertsAPI.dismiss(alert.id);
      toast.success('Alert resolved');
      onDone();
    } catch {
      toast.error('Could not resolve the alert. Please try again.');
      setBusy(false);
    }
  };
  return (
    <div className="v16-item">
      <span className="v16-item-text"><b>{alert.linked_entity_name || 'Visa'}</b><small>{alert.message} · {dateTime(alert.due_at)}</small></span>
      {late && <Tag tone="red">Overdue</Tag>}
      <button type="button" className="v16-btn" disabled={busy} onClick={resolve}>Resolve</button>
    </div>
  );
}
