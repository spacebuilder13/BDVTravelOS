import React from 'react';
import { Field } from '../leads/parts';

export const isPin = (pin) => /^\d{4}$/.test(pin);
export const serverSays = (error, fallback) => (typeof error.response?.data?.detail === 'string' ? error.response.data.detail : fallback);

export default function PinBox({ label, value, onChange, current }) {
  return (
    <Field label={label}>
      <input className="v16-input" type="password" inputMode="numeric" maxLength={4} autoComplete={current ? 'current-password' : 'new-password'}
        value={value} onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} />
    </Field>
  );
}
