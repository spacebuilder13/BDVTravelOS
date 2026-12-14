import React, { useState, useEffect, useCallback } from 'react';
import { quotesAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'sonner';
import { Wallet, Plus, Trash2, CalendarClock } from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';

const METHODS = ['UPI', 'NEFT/RTGS/IMPS', 'Cash', 'Cheque', 'Card', 'Bank Transfer (Intl)', 'Other'];
const DELETE_ROLES = ['admin', 'accounts'];

const STATUS_STYLE = {
  Unpaid:     { color: '#d64545', bg: '#fff1f1' },
  'Part paid': { color: '#b7791f', bg: '#fffbeb' },
  Paid:       { color: '#1f9d55', bg: '#f0fdf4' },
  Overpaid:   { color: '#2563eb', bg: '#eff6ff' },
};

const fmt = (n) => (parseFloat(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const fmtDate = (d) => {
  if (!d) return '—';
  try {
    const p = parseISO(d);
    return isValid(p) ? format(p, 'dd MMM yyyy') : d;
  } catch { return d; }
};
// Local date (IST in the office), not UTC, so early-morning receipts get today's date
const today = () => format(new Date(), 'yyyy-MM-dd');

const inputCls =
  'w-full h-8 px-2 rounded-lg border border-[#e6e9f0] bg-white text-xs text-[#0b1220] focus:outline-none focus:ring-1 focus:ring-[#c9a84c]';

/**
 * Client receipts against a quote: what the client has paid, what they still
 * owe, and by when. Totals always come back from the server, never summed here.
 */
export function QuotePaymentsPanel({ quote, onTotalsChange }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ amount: '', paid_on: today(), method: 'UPI', reference: '', notes: '' });

  const canDelete = DELETE_ROLES.includes(user?.role);

  const apply = useCallback((data) => {
    setSummary(data);
    onTotalsChange?.({
      amount_received: data.amount_received,
      balance_due: data.balance_due,
      payment_status: data.payment_status,
      balance_due_date: data.balance_due_date,
    });
  }, [onTotalsChange]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    quotesAPI.listPayments(quote.id)
      .then(res => { if (alive) setSummary(res.data); })
      .catch(() => { if (alive) toast.error('Could not load payments'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [quote.id, quote.grand_total_base]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) {
      toast.error('Enter the amount received');
      return;
    }
    setSaving(true);
    try {
      const res = await quotesAPI.addPayment(quote.id, { ...form, amount });
      apply(res.data);
      setForm({ amount: '', paid_on: today(), method: form.method, reference: '', notes: '' });
      setShowForm(false);
      toast.success(`${res.data.currency} ${fmt(amount)} recorded`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Remove the ${p.currency} ${fmt(p.amount)} payment of ${fmtDate(p.paid_on)}? This is logged.`)) return;
    try {
      const res = await quotesAPI.deletePayment(quote.id, p.id);
      apply(res.data);
      toast.success('Payment removed');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not remove payment');
    }
  };

  const handleDueDate = async (value) => {
    try {
      const res = await quotesAPI.setBalanceDue(quote.id, value || null);
      apply(res.data);
      toast.success(value ? `Balance due by ${fmtDate(value)}` : 'Due date cleared');
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not set due date');
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#e6e9f0] p-3 text-xs text-[#5b6475]" data-testid="quote-payments-panel">
        Loading payments…
      </div>
    );
  }
  if (!summary) return null;

  const st = STATUS_STYLE[summary.payment_status] || STATUS_STYLE.Unpaid;
  const cur = summary.currency;
  const dueOverdue = summary.balance_due > 0 && summary.balance_due_date && summary.balance_due_date < today();

  return (
    <div className="rounded-xl border border-[#e6e9f0] overflow-hidden" data-testid="quote-payments-panel">
      <div className="px-3 py-2 bg-[#f2f4f8] border-b border-[#e6e9f0] flex items-center gap-2">
        <Wallet className="w-3.5 h-3.5 text-[#5b6475]" />
        <p className="text-[9px] uppercase tracking-widest text-[#5b6475] font-semibold">Client Payments</p>
        <span
          className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-semibold"
          style={{ color: st.color, backgroundColor: st.bg }}
          data-testid="quote-payment-status"
        >
          {summary.payment_status}
        </span>
      </div>

      {/* Received / Balance */}
      <div className="grid grid-cols-2 divide-x divide-[#f2f4f8] bg-white">
        <div className="px-3 py-2.5">
          <p className="text-[10px] text-[#5b6475]">Received</p>
          <p className="text-sm font-bold text-[#1f9d55] [font-variant-numeric:tabular-nums]" data-testid="quote-amount-received">
            {cur} {fmt(summary.amount_received)}
          </p>
        </div>
        <div className="px-3 py-2.5">
          <p className="text-[10px] text-[#5b6475]">Balance due</p>
          <p
            className={`text-sm font-bold [font-variant-numeric:tabular-nums] ${summary.balance_due > 0 ? 'text-[#d64545]' : 'text-[#0b1220]'}`}
            data-testid="quote-balance-due"
          >
            {cur} {fmt(summary.balance_due)}
          </p>
        </div>
      </div>

      {/* Balance due date */}
      <div className="px-3 py-2 bg-white border-t border-[#e6e9f0] flex items-center gap-2">
        <CalendarClock className={`w-3.5 h-3.5 ${dueOverdue ? 'text-[#d64545]' : 'text-[#5b6475]'}`} />
        <span className={`text-[11px] ${dueOverdue ? 'text-[#d64545] font-semibold' : 'text-[#5b6475]'}`}>
          {dueOverdue ? 'Balance overdue since' : 'Balance due by'}
        </span>
        <input
          type="date"
          value={summary.balance_due_date || ''}
          onChange={e => handleDueDate(e.target.value)}
          className="ml-auto h-7 px-2 rounded-lg border border-[#e6e9f0] bg-white text-[11px] text-[#0b1220]"
          data-testid="quote-balance-due-date"
        />
      </div>

      {/* Receipts */}
      {summary.payments.length > 0 && (
        <div className="divide-y divide-[#f2f4f8] bg-white border-t border-[#e6e9f0]">
          {summary.payments.map(p => (
            <div key={p.id} className="px-3 py-2 flex items-start gap-2" data-testid={`quote-payment-${p.id}`}>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#0b1220]">
                  {p.currency} {fmt(p.amount)}
                  <span className="font-normal text-[#5b6475]"> · {p.method} · {fmtDate(p.paid_on)}</span>
                </p>
                <p className="text-[10px] text-[#5b6475] truncate">
                  {p.reference ? `Ref ${p.reference} · ` : ''}by {p.recorded_by}
                  {p.notes ? ` · ${p.notes}` : ''}
                </p>
              </div>
              {canDelete && (
                <button
                  onClick={() => handleDelete(p)}
                  className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-red-50 flex-shrink-0"
                  title="Remove payment (admin / accounts)"
                  data-testid={`quote-payment-delete-${p.id}`}
                >
                  <Trash2 className="w-3 h-3 text-red-500" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add receipt */}
      <div className="bg-[#f7f8fb] border-t border-[#e6e9f0] p-3">
        {!showForm ? (
          <button
            onClick={() => {
              setForm(f => ({ ...f, amount: summary.balance_due > 0 ? String(summary.balance_due) : '' }));
              setShowForm(true);
            }}
            className="w-full h-8 rounded-lg border border-dashed border-[#c9a84c] text-[11px] font-semibold text-[#b7791f] flex items-center justify-center gap-1 hover:bg-[rgba(201,168,76,0.08)]"
            data-testid="quote-add-payment-btn"
          >
            <Plus className="w-3 h-3" /> Record payment received
          </button>
        ) : (
          <form onSubmit={handleAdd} className="space-y-2" data-testid="quote-add-payment-form">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-[#5b6475]">Amount ({cur})</span>
                <input
                  type="number" min="0" step="0.01" required autoFocus
                  value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  className={inputCls}
                  data-testid="payment-amount-input"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[#5b6475]">Received on</span>
                <input
                  type="date" required
                  value={form.paid_on}
                  onChange={e => setForm(f => ({ ...f, paid_on: e.target.value }))}
                  className={inputCls}
                  data-testid="payment-date-input"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[#5b6475]">Method</span>
                <select
                  value={form.method}
                  onChange={e => setForm(f => ({ ...f, method: e.target.value }))}
                  className={inputCls}
                  data-testid="payment-method-select"
                >
                  {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] text-[#5b6475]">UTR / cheque / txn ref</span>
                <input
                  type="text"
                  value={form.reference}
                  onChange={e => setForm(f => ({ ...f, reference: e.target.value }))}
                  className={inputCls}
                  data-testid="payment-reference-input"
                />
              </label>
            </div>
            <input
              type="text" placeholder="Note (optional), e.g. advance for hotel blocking"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className={inputCls}
              data-testid="payment-notes-input"
            />
            <div className="flex gap-2">
              <button
                type="button" onClick={() => setShowForm(false)}
                className="flex-1 h-8 rounded-lg border border-[#e6e9f0] bg-white text-[11px] text-[#5b6475]"
              >
                Cancel
              </button>
              <button
                type="submit" disabled={saving}
                className="flex-1 h-8 rounded-lg text-[11px] font-semibold"
                style={{ backgroundColor: '#0a1628', color: '#c9a84c' }}
                data-testid="payment-save-btn"
              >
                {saving ? 'Saving…' : 'Save payment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
