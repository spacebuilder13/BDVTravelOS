import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText, Loader2, Save, Wand2, Copy, CheckCircle2, Download
} from 'lucide-react';
import { Sheet, SheetContent } from '../ui/sheet';
import { Button } from '../ui/button';
import { toast } from 'sonner';
import { listTaxProfiles, getQuoteTerms, updateQuoteTerms } from '../../services/plannerAPI';
import { updateTrip } from '../../services/tripAPI';
import { QuotePdfPreviewDialog } from './QuotePdfPreviewDialog';

const TYPE_LABELS = {
  flight: 'Flight', train: 'Train', bus: 'Bus', ferry: 'Ferry', cruise: 'Cruise',
  transfer: 'Transfer', self_drive: 'Self Drive', stay: 'Stay',
  activity: 'Activity', attraction: 'Attraction', meal: 'Meal',
  visa: 'Visa', insurance: 'Insurance', misc: 'Misc',
};

const TYPE_COLORS = {
  flight: '#4FC3F7', train: '#4FC3F7', bus: '#4FC3F7', ferry: '#4FC3F7',
  cruise: '#4FC3F7', transfer: '#8FB3C7', self_drive: '#8FB3C7',
  stay: '#2F9E6F', activity: '#FFB300', attraction: '#FFB300', meal: '#FFB300',
  visa: '#8FB3C7', insurance: '#8FB3C7', misc: '#8FB3C7',
};

const fmtCurrency = (amount, currency = 'INR') => {
  if (amount == null || isNaN(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency}${Math.round(amount)}`;
  }
};

// ── Quote Line Item ───────────────────────────────────────────────────────────
function QuoteLineItem({ item, currency, onPriceChange }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const color = TYPE_COLORS[item.type] || '#8FB3C7';

  const startEdit = () => { setVal(String(item.sell_price || 0)); setEditing(true); };
  const commitEdit = () => {
    const n = parseFloat(val);
    if (!isNaN(n)) onPriceChange(item.id, n);
    setEditing(false);
  };

  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 group"
      style={{ borderBottom: '1px solid var(--qb-divider)' }}
      data-testid={`quote-line-${item.id}`}
    >
      <div className="flex-shrink-0 w-1.5 h-6 rounded-full" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--app-fg)' }}>{item.title}</p>
        <p className="text-[10px] truncate" style={{ color: 'var(--app-muted)' }}>
          {TYPE_LABELS[item.type] || item.type}{item.supplier_name ? ` · ${item.supplier_name}` : ''}
          {item.nights > 0 ? ` · ${item.nights}N` : ''}
        </p>
      </div>
      {/* Sell price cell */}
      <div className="flex-shrink-0 text-right min-w-[100px]">
        {editing ? (
          <input
            autoFocus
            value={val}
            onChange={e => setVal(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={e => e.key === 'Enter' && commitEdit()}
            type="number"
            step="0.01"
            className="w-24 h-7 text-sm text-right px-2 rounded border font-mono"
            style={{ background: 'var(--qb-field)', border: '1px solid var(--cta)', color: 'var(--cta)' }}
          />
        ) : (
          <button
            type="button"
            onClick={startEdit}
            className="text-sm font-bold font-mono transition-colors hover:opacity-80"
            style={{ color: 'var(--cta)' }}
            data-testid={`quote-price-${item.id}`}
          >
            {fmtCurrency(item.sell_price, currency)}
          </button>
        )}
      </div>
    </div>
  );
}

const linesToList = (text) => (text || '').split('\n').map(l => l.trim()).filter(Boolean);
const listToLines = (list) => (Array.isArray(list) ? list.join('\n') : '');

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + (days || 0));
  return d.toISOString().slice(0, 10);
}

/**
 * Quote totals, same formula as the old quote builder (compute_quote_totals):
 *   taxable = subtotal − discount
 *   GST     = taxable × GST%
 *   TCS     = (taxable + GST) × TCS%   (only when TCS is on)
 *   grand   = taxable + GST + TCS
 */
export function computeQuoteTotals(lineItems, q) {
  const subtotal = lineItems.reduce((s, c) => s + (c.sell_price || 0), 0);
  const discount = Math.max(0, parseFloat(q.discount) || 0);
  const taxable  = subtotal - discount;
  const gstRate  = parseFloat(q.gst_rate) || 0;
  const tcsRate  = q.tcs_enabled ? (parseFloat(q.tcs_rate) || 0) : 0;
  const gst      = taxable * gstRate / 100;
  const tcs      = (taxable + gst) * tcsRate / 100;
  return {
    subtotal: Math.round(subtotal), discount: Math.round(discount), taxable: Math.round(taxable),
    gst: Math.round(gst), tcs: Math.round(tcs), taxTotal: Math.round(gst + tcs),
    grand: Math.round(taxable + gst + tcs), gstRate, tcsRate,
  };
}

const smallInput = 'h-8 text-sm px-2 rounded border font-mono w-full';
const fieldStyle = { background: 'var(--qb-field)', border: '1px solid var(--qb-field-border)', color: 'var(--app-fg)' };

function MiniField({ label, children }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-1" style={{ color: 'var(--app-muted)' }}>{label}</p>
      {children}
    </div>
  );
}

// ── Main QuoteDrawer ──────────────────────────────────────────────────────────
export function QuoteDrawer({ open, onClose, trip, components, onTripUpdated }) {
  const [taxProfiles, setTaxProfiles]   = useState([]);
  const [lineItems, setLineItems]       = useState([]);
  const [terms, setTerms]               = useState('');
  // Quote-level fields (saved on the trip): travellers, GST/TCS, discount,
  // validity, inclusions and exclusions.
  const [quote, setQuote]               = useState({});
  const [savingQuote, setSavingQuote]   = useState(false);
  const setQ = (k, v) => setQuote(q => ({ ...q, [k]: v }));
  const discount = parseFloat(quote.discount) || 0;
  const [version, setVersion]           = useState(1);
  const [loadingTax, setLoadingTax]     = useState(false);
  const [savingTerms, setSavingTerms]   = useState(false);
  const [saved, setSaved]               = useState(false);
  const [buildingPdf, setBuildingPdf]   = useState(false);
  const [pdfPreview, setPdfPreview]     = useState(null); // { blob, filename } | null

  // Init line items from trip components
  useEffect(() => {
    if (open && components) {
      setLineItems(components.map(c => ({ ...c })));
      setVersion(trip?.quote_version || 1);
    }
  }, [open, components, trip?.quote_version]);

  // Load tax profiles & terms
  useEffect(() => {
    if (!open) return;
    setLoadingTax(true);
    Promise.all([listTaxProfiles(), getQuoteTerms()])
      .then(([taxes, termsData]) => {
        const enabled = taxes.filter(t => t.is_enabled);
        setTaxProfiles(enabled);
        // Defaults: what this quote saved, else the tax profiles / terms template.
        const profileRate = (label) => enabled.find(t => (t.label || '').toUpperCase().startsWith(label))?.rate;
        setTerms(trip?.terms_and_conditions ?? termsData?.terms_and_conditions ?? '');
        setQuote({
          adults:         trip?.adults ?? 2,
          children:       Array.isArray(trip?.children) ? trip.children.length : 0,
          infants:        trip?.infants ?? 0,
          gst_rate:       trip?.gst_rate ?? profileRate('GST') ?? 5,
          tcs_enabled:    trip?.tcs_enabled ?? false,
          tcs_rate:       trip?.tcs_rate ?? profileRate('TCS') ?? 5,
          discount:       trip?.discount ?? 0,
          validity_date:  trip?.validity_date || (termsData?.validity_days ? addDaysISO(termsData.validity_days) : ''),
          inclusions:     listToLines(trip?.inclusions?.length ? trip.inclusions : termsData?.inclusions),
          exclusions:     listToLines(trip?.exclusions?.length ? trip.exclusions : termsData?.exclusions),
        });
      })
      .catch(e => console.error('QuoteDrawer load', e))
      .finally(() => setLoadingTax(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const currency = trip?.currency || 'INR';

  const totals = useMemo(() => computeQuoteTotals(lineItems, quote), [lineItems, quote]);

  // Children are stored as a list (name/age); keep existing entries, pad or trim to the count.
  const childrenList = (count) => {
    const existing = Array.isArray(trip?.children) ? trip.children : [];
    const n = Math.max(0, parseInt(count, 10) || 0);
    return Array.from({ length: n }, (_, i) => existing[i] || {});
  };

  const handleSaveQuote = async ({ close = false } = {}) => {
    if (!trip?.id) return;
    setSavingQuote(true);
    try {
      const updated = await updateTrip(trip.id, {
        adults:        Math.max(0, parseInt(quote.adults, 10) || 0),
        children:      childrenList(quote.children),
        infants:       Math.max(0, parseInt(quote.infants, 10) || 0),
        gst_rate:      parseFloat(quote.gst_rate) || 0,
        tcs_enabled:   !!quote.tcs_enabled,
        tcs_rate:      parseFloat(quote.tcs_rate) || 0,
        discount:      Math.max(0, parseFloat(quote.discount) || 0),
        validity_date: quote.validity_date || null,
        inclusions:    linesToList(quote.inclusions),
        exclusions:    linesToList(quote.exclusions),
        terms_and_conditions: terms,
      });
      if (onTripUpdated && updated) onTripUpdated(updated);
      toast.success('Quote saved');
      if (close) onClose();
    } catch (e) { toast.error('Save failed: ' + e.message); }
    finally { setSavingQuote(false); }
  };

  const handlePriceChange = useCallback((id, price) => {
    setLineItems(prev => prev.map(item => item.id === id ? { ...item, sell_price: price } : item));
  }, []);

  const handleSmartFill = () => {
    setLineItems(components.map(c => ({ ...c })));
    toast.success('Smart filled from trip components');
  };

  const handleNewVersion = async () => {
    const newVer = version + 1;
    try {
      await updateTrip(trip.id, { quote_version: newVer });
      setVersion(newVer);
      toast.success(`Version v${newVer} created — line items copied from v${version}`);
    } catch (e) { toast.error('Version bump failed: ' + e.message); }
  };

  const handleSaveTerms = async () => {
    setSavingTerms(true);
    try {
      await updateQuoteTerms({ terms_and_conditions: terms });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      toast.success('Terms saved as template');
    } catch (e) { toast.error('Save failed: ' + e.message); }
    finally { setSavingTerms(false); }
  };

  // Internal trip summary PDF: built from the drawer's current state (so
  // on-screen price/discount/terms edits are included), shown in a preview.
  const handleDownloadPdf = async () => {
    setBuildingPdf(true);
    try {
      const { buildQuoteSummaryPdf, quoteSummaryFilename } = await import('./quoteSummaryPdf');
      const taxRows = [
        { label: `GST (${totals.gstRate}%)`, amount: totals.gst },
        ...(quote.tcs_enabled ? [{ label: `TCS (${totals.tcsRate}%)`, amount: totals.tcs }] : []),
      ];
      const blob = buildQuoteSummaryPdf({
        trip: {
          ...trip,
          adults: parseInt(quote.adults, 10) || 0,
          children: childrenList(quote.children),
          infants: parseInt(quote.infants, 10) || 0,
        },
        version, components: lineItems, taxRows, discount, totals, terms, currency,
        validityDate: quote.validity_date,
        inclusions: linesToList(quote.inclusions),
        exclusions: linesToList(quote.exclusions),
      });
      setPdfPreview({ blob, filename: quoteSummaryFilename(trip, version) });
    } catch (e) {
      console.error('QuoteDrawer pdf', e);
      toast.error('Could not build PDF: ' + e.message);
    } finally { setBuildingPdf(false); }
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent
        side="right"
        className="w-[520px] flex flex-col p-0 overflow-hidden"
        style={{ background: 'var(--qb-modal)', border: '1px solid var(--stroke-soft)' }}
        data-testid="quote-drawer"
      >
        {/* ── Header ─────────────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--qb-divider)' }}
        >
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--cta)' }} />
              <p className="text-sm font-bold" style={{ color: 'var(--app-fg)', fontFamily: 'Figtree, sans-serif' }}>Quote Builder</p>
              {/* Version badge */}
              <span
                className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: 'rgba(0,229,255,0.12)', color: 'var(--cta)', border: '1px solid rgba(0,229,255,0.25)' }}
                data-testid="quote-version-badge"
              >
                v{version}
              </span>
            </div>
            <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
              {trip?.client_name}{trip?.quote_no ? ` · #${trip.quote_no}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSmartFill}
              className="flex items-center gap-1.5 h-7 px-3 rounded-lg text-xs transition-all"
              style={{ background: 'rgba(255,179,0,0.10)', color: '#FFB300', border: '1px solid rgba(255,179,0,0.25)' }}
              title="Smart fill from trip components"
              data-testid="smart-fill-btn"
            >
              <Wand2 className="w-3 h-3" /> Smart Fill
            </button>
            <button
              type="button"
              onClick={handleNewVersion}
              className="flex items-center gap-1.5 h-7 px-3 rounded-lg text-xs transition-all"
              style={{ background: 'rgba(47,158,111,0.10)', color: '#2F9E6F', border: '1px solid rgba(47,158,111,0.25)' }}
              title="Create new quote version"
              data-testid="new-version-btn"
            >
              <Copy className="w-3 h-3" /> v{version + 1}
            </button>
          </div>
        </div>

        {/* ── Body ───────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          {/* Line items */}
          <div className="py-2">
            <div
              className="flex items-center gap-2 px-4 py-2"
              style={{ borderBottom: '1px solid var(--qb-divider)' }}
            >
              <p className="text-[10px] uppercase tracking-[0.22em] font-semibold flex-1" style={{ color: 'var(--app-muted)' }}>Component</p>
              <p className="text-[10px] uppercase tracking-[0.22em] font-semibold" style={{ color: 'var(--app-muted)' }}>Sell Price</p>
            </div>

            {lineItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2" style={{ color: 'var(--app-muted)' }}>
                <FileText className="w-8 h-8 opacity-20" />
                <p className="text-sm">No components on this trip.</p>
                <p className="text-xs opacity-60">Add components via the Trip Rail first.</p>
              </div>
            ) : (
              lineItems.map(item => (
                <QuoteLineItem
                  key={item.id}
                  item={item}
                  currency={currency}
                  onPriceChange={handlePriceChange}
                />
              ))
            )}
          </div>

          {/* Quote details: travellers + validity */}
          <div className="px-4 py-3 space-y-3" style={{ borderTop: '1px solid var(--qb-divider)' }} data-testid="quote-details">
            <p className="text-[10px] uppercase tracking-[0.22em] font-semibold" style={{ color: 'var(--app-muted)' }}>Quote details</p>
            <div className="grid grid-cols-4 gap-2">
              <MiniField label="Adults">
                <input type="number" min="0" value={quote.adults ?? ''} onChange={e => setQ('adults', e.target.value)} className={smallInput} style={fieldStyle} data-testid="quote-adults" />
              </MiniField>
              <MiniField label="Children">
                <input type="number" min="0" value={quote.children ?? ''} onChange={e => setQ('children', e.target.value)} className={smallInput} style={fieldStyle} data-testid="quote-children" />
              </MiniField>
              <MiniField label="Infants">
                <input type="number" min="0" value={quote.infants ?? ''} onChange={e => setQ('infants', e.target.value)} className={smallInput} style={fieldStyle} data-testid="quote-infants" />
              </MiniField>
              <MiniField label="Valid until">
                <input type="date" value={quote.validity_date || ''} onChange={e => setQ('validity_date', e.target.value)} className={smallInput} style={fieldStyle} data-testid="quote-validity" />
              </MiniField>
            </div>
          </div>

          {/* Subtotal + discount */}
          <div className="flex items-center justify-between px-4 py-2.5" style={{ borderTop: '1px solid var(--qb-divider)' }}>
            <p className="text-sm" style={{ color: 'var(--app-muted)' }}>Subtotal</p>
            <p className="text-sm font-bold font-mono" style={{ color: 'var(--app-fg)' }}>{fmtCurrency(totals.subtotal, currency)}</p>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5" style={{ borderTop: '1px solid var(--qb-divider)' }}>
            <p className="text-sm" style={{ color: 'var(--app-muted)' }}>Discount <span className="text-[10px]">(before tax)</span></p>
            <div className="flex items-center gap-1">
              <span style={{ color: 'var(--app-muted)', fontSize: '12px' }}>-</span>
              <input
                type="number"
                value={quote.discount ?? 0}
                onChange={e => setQ('discount', e.target.value)}
                step="100"
                min="0"
                className="w-24 h-7 text-sm text-right px-2 rounded border font-mono"
                style={{ background: 'var(--qb-field)', border: '1px solid var(--qb-field-border)', color: 'var(--danger)' }}
                data-testid="discount-input"
              />
            </div>
          </div>

          {/* GST + TCS (old quote builder formula) */}
          <div style={{ borderTop: '1px solid var(--qb-divider)' }} data-testid="quote-taxes">
            <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid var(--qb-divider)' }}>
              <div className="flex items-center gap-2">
                <p className="text-sm" style={{ color: 'var(--app-fg)' }}>GST</p>
                <input type="number" min="0" max="100" step="0.5" value={quote.gst_rate ?? ''} onChange={e => setQ('gst_rate', e.target.value)}
                  className="w-16 h-7 text-sm text-right px-2 rounded border font-mono" style={fieldStyle} data-testid="gst-rate-input" />
                <span className="text-xs" style={{ color: 'var(--app-muted)' }}>% of {fmtCurrency(totals.taxable, currency)}</span>
              </div>
              <p className="text-sm font-bold font-mono" style={{ color: 'var(--app-fg)' }}>{fmtCurrency(totals.gst, currency)}</p>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid var(--qb-divider)' }}>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-sm cursor-pointer" style={{ color: 'var(--app-fg)' }}>
                  <input type="checkbox" checked={!!quote.tcs_enabled} onChange={e => setQ('tcs_enabled', e.target.checked)} data-testid="tcs-enabled-switch" />
                  TCS
                </label>
                {quote.tcs_enabled && (
                  <>
                    <input type="number" min="0" max="100" step="0.5" value={quote.tcs_rate ?? ''} onChange={e => setQ('tcs_rate', e.target.value)}
                      className="w-16 h-7 text-sm text-right px-2 rounded border font-mono" style={fieldStyle} data-testid="tcs-rate-input" />
                    <span className="text-xs" style={{ color: 'var(--app-muted)' }}>% of total incl. GST</span>
                  </>
                )}
              </div>
              <p className="text-sm font-bold font-mono" style={{ color: quote.tcs_enabled ? 'var(--app-fg)' : 'var(--app-muted)' }}>
                {quote.tcs_enabled ? fmtCurrency(totals.tcs, currency) : 'Off'}
              </p>
            </div>
          </div>

          {/* Grand total */}
          <div
            className="flex items-center justify-between px-4 py-4"
            style={{
              background: 'rgba(0,229,255,0.04)',
              borderTop: '2px solid rgba(0,229,255,0.20)',
            }}
          >
            <p className="text-sm font-bold" style={{ color: 'var(--app-fg)', fontFamily: 'Figtree, sans-serif' }}>Grand Total</p>
            <p
              className="text-xl font-bold font-mono"
              style={{ color: 'var(--cta)' }}
              data-testid="quote-grand-total"
            >
              {fmtCurrency(totals.grand, currency)}
            </p>
          </div>

          {/* Breakdown chips */}
          <div className="flex items-center gap-3 px-4 pb-4 flex-wrap">
            <span className="text-[10px] font-mono" style={{ color: 'var(--app-muted)' }}>Subtotal: {fmtCurrency(totals.subtotal, currency)}</span>
            {discount > 0 && <span className="text-[10px] font-mono" style={{ color: 'var(--danger)' }}>Disc: -{fmtCurrency(totals.discount, currency)}</span>}
            <span className="text-[10px] font-mono" style={{ color: 'var(--app-muted)' }}>GST: +{fmtCurrency(totals.gst, currency)}</span>
            {quote.tcs_enabled && <span className="text-[10px] font-mono" style={{ color: 'var(--app-muted)' }}>TCS: +{fmtCurrency(totals.tcs, currency)}</span>}
          </div>

          {/* Inclusions / exclusions (one per line) */}
          <div className="mx-4 mb-3 grid grid-cols-2 gap-3" data-testid="quote-inc-exc">
            {[['inclusions', 'Inclusions', 'Return flights\nDaily breakfast'], ['exclusions', 'Exclusions', 'Visa fees\nPersonal expenses']].map(([k, label, ph]) => (
              <div key={k} className="rounded-xl p-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--stroke-soft)' }}>
                <p className="text-[10px] uppercase tracking-[0.22em] font-semibold mb-2" style={{ color: 'var(--app-muted)' }}>{label} <span className="normal-case tracking-normal">(one per line)</span></p>
                <textarea
                  value={quote[k] || ''}
                  onChange={e => setQ(k, e.target.value)}
                  rows={5}
                  placeholder={ph}
                  className="w-full text-xs rounded-lg p-2 resize-none"
                  style={{ ...fieldStyle, outline: 'none' }}
                  data-testid={`quote-${k}`}
                />
              </div>
            ))}
          </div>

          {/* T&C section */}
          <div
            className="mx-4 mb-4 rounded-xl p-4"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--stroke-soft)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] uppercase tracking-[0.22em] font-semibold" style={{ color: 'var(--app-muted)' }}>Terms & Conditions</p>
              <div className="flex items-center gap-2">
                {saved && <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#2F9E6F' }} />}
                <button
                  type="button"
                  onClick={handleSaveTerms}
                  disabled={savingTerms}
                  className="flex items-center gap-1 h-6 px-2 rounded text-[10px] transition-all"
                  style={{ background: 'rgba(0,229,255,0.08)', color: 'var(--cta)', border: '1px solid rgba(0,229,255,0.20)' }}
                  data-testid="save-terms-btn"
                >
                  {savingTerms ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Save className="w-2.5 h-2.5" />}
                  Save Template
                </button>
              </div>
            </div>
            <textarea
              value={terms}
              onChange={e => setTerms(e.target.value)}
              rows={6}
              placeholder="Enter terms and conditions for this quote..."
              className="w-full text-xs rounded-lg p-3 resize-none"
              style={{
                background: 'var(--qb-field)',
                border: '1px solid var(--qb-field-border)',
                color: 'var(--app-fg)',
                outline: 'none',
              }}
              data-testid="terms-textarea"
            />
          </div>
        </div>

        {/* ── Footer ──────────────────────────────────────────────── */}
        <div
          className="flex-shrink-0 flex items-center justify-between px-5 py-3"
          style={{ borderTop: '1px solid var(--qb-divider)', background: 'rgba(0,0,0,0.20)' }}
        >
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            {lineItems.length} item{lineItems.length !== 1 ? 's' : ''} · {fmtCurrency(totals.grand, currency)}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadPdf}
              disabled={lineItems.length === 0 || loadingTax || buildingPdf}
              className="h-8 px-3 text-xs"
              data-testid="quote-download-pdf-btn"
            >
              {buildingPdf ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
              Download PDF
            </Button>
            <Button
              onClick={() => handleSaveQuote({ close: true })}
              disabled={savingQuote}
              className="h-8 px-4 text-xs"
              style={{ background: 'var(--cta)', color: 'var(--app-bg)' }}
              data-testid="quote-close-btn"
            >
              {savingQuote ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Save &amp; close
            </Button>
          </div>
        </div>

        <QuotePdfPreviewDialog
          blob={pdfPreview?.blob || null}
          filename={pdfPreview?.filename || 'Trip-Summary.pdf'}
          onClose={() => setPdfPreview(null)}
        />
      </SheetContent>
    </Sheet>
  );
}
