import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

const STAGE_TONES = {
  New: 'blue', Qualified: 'violet', Quoted: 'gold', 'Follow-up': 'blue', Converted: 'green', Lost: 'red',
};

export const Tag = ({ tone = 'blue', children }) => <span className={`v16-tag ${tone}`}>{children}</span>;
export const StageTag = ({ stage }) => (stage ? <Tag tone={STAGE_TONES[stage]}>{stage}</Tag> : '—');

export function Tabs({ label, options, value, onChange, disabled }) {
  return (
    <div className="v16-tabs" role="group" aria-label={label}>
      {options.map(({ id, name = id }) => (
        <button type="button" key={id} disabled={disabled} aria-pressed={value === id}
          className={`v16-btn ${value === id ? 'active' : 'plain'}`} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function PageHead({ crumb, title, hint, children }) {
  return (
    <>
      {crumb && (
        <nav className="v16-crumbs" aria-label="You are here">
          <Link to="/app/crm">Leads &amp; Clients</Link><ChevronRight size={16} /><span>{crumb}</span>
        </nav>
      )}
      <div className="v16-head">
        <div><h1>{title}</h1><p>{hint}</p></div>
        <div className="v16-actions">{children}</div>
      </div>
    </>
  );
}

export function Panel({ title, action, children, ...rest }) {
  return (
    <section className="v16-panel v16-card" {...rest}>
      <div className="v16-between"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  );
}

export const Facts = ({ items }) => (
  <dl className="v16-facts">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || value === 0 ? value : '—'}</dd></div>)}
  </dl>
);

/** A row with an icon. It is a link with `to`, otherwise plain. */
export function Item({ icon: Icon, tone = 'blue', title, hint, to, state, children }) {
  const body = (
    <>
      <span className={`v16-tile ${tone}`}><Icon size={18} /></span>
      <span className="v16-item-text"><b>{title}</b><small>{hint}</small></span>
      {children}
      {to && <ChevronRight size={18} />}
    </>
  );
  return to ? <Link className="v16-item" to={to} state={state}>{body}</Link> : <div className="v16-item">{body}</div>;
}

export const Field = ({ label, wide, children }) => (
  <label className={`v16-field${wide ? ' wide' : ''}`}><span>{label}</span>{children}</label>
);

export function PageState({ failed, missing, onRetry }) {
  if (missing) return <div className="v16-panel v16-empty">This record no longer exists. <Link to="/app/crm">Back to Leads &amp; Clients</Link></div>;
  if (failed) {
    return (
      <div className="v16-panel v16-empty" role="alert">
        This page could not be loaded.
        <button type="button" className="v16-btn" onClick={onRetry}>Try again</button>
      </div>
    );
  }
  return <div className="v16-panel v16-empty" role="status">Loading…</div>;
}
