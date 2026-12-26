import React, { createContext, useContext } from 'react';
import { X } from 'lucide-react';
import { Field } from '../leads/parts';

export const Sheet = createContext(null); // { draft, set(path, value), add(kind), remove(kind, index) }
export const useSheet = () => useContext(Sheet);
const at = (value, path) => path.split('.').reduce((v, key) => v[key], value);

export function setAt(value, path, next) {
  const [key, ...rest] = Array.isArray(path) ? path : path.split('.');
  const copy = Array.isArray(value) ? [...value] : { ...value };
  copy[key] = rest.length ? setAt(value[key], rest, next) : next;
  return copy;
}

const format = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (n) => (n == null ? '—' : `₹${format.format(n)}`);
export const amount = (n) => (n == null ? '—' : format.format(n));

/** A box bound to one value of the sheet. `money` lines numbers up on the right. */
export function Box({ path, type = 'text', money, label, onChange, ...rest }) {
  const { draft, set } = useSheet();
  return (
    <input className={`v16-input${money ? ' v16-num' : ''}`} type={type} inputMode={money ? 'decimal' : undefined} aria-label={label} autoComplete="off"
      value={at(draft, path)} onChange={e => (onChange || (v => set(path, v)))(e.target.value)} {...rest} />
  );
}
export function Choice({ path, options, label }) {
  const { draft, set } = useSheet();
  return <select className="v16-input" aria-label={label} value={at(draft, path)} onChange={e => set(path, e.target.value)}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select>;
}
export const Entry = ({ label, options, ...box }) => <Field label={label}>{options ? <Choice options={options} {...box} /> : <Box {...box} />}</Field>;
export const Sum = ({ label, children }) => <div className="v16-field v16-sum"><span>{label}</span><b>{children}</b></div>;

export function Section({ title, icon: Icon, tone, action, children }) {
  return (
    <section className={`v16-panel v16-cost ${tone}`}>
      <header><h2><Icon size={20} />{title}</h2>{action}</header>
      <div className="v16-cost-body">{children}</div>
    </section>
  );
}
export const Total = ({ label, children }) => <div className="v16-cost-total"><span>{label}</span><b>{children}</b></div>;
export const Pick = ({ label, options, value, onChange }) => (
  <div className="v16-row v16-pick" role="group" aria-label={label}>
    {options.map(([key, name]) => <button type="button" key={key} className={`v16-btn${key === value ? ' primary' : ''}`} aria-pressed={key === value} onClick={() => onChange(key)}>{name}</button>)}
  </div>
);
export function Remove({ kind, index, name }) {
  const { remove } = useSheet();
  return <button type="button" className="v16-btn plain" aria-label={`Remove ${name}`} onClick={() => remove(kind, index)}><X size={16} />Remove</button>;
}

/** The adult, child and infant boxes of an international price. Blank ones use the adult price. */
export function PersonPrices({ path, label, adultLabel = label }) {
  const { draft } = useSheet();
  const children = Number(draft.pax.children_with_bed) > 0;
  const infants = Number(draft.pax.infants) > 0;
  return (
    <>
      <Entry label={children || infants ? `Adult · ${adultLabel}` : adultLabel} path={`${path}.adult`} money />
      {children && <Entry label="Child cost" path={`${path}.child`} money placeholder="Adult rate" />}
      {infants && <Entry label="Infant cost" path={`${path}.infant`} money placeholder="Adult rate" />}
    </>
  );
}
