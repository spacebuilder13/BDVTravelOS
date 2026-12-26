import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { shortDate } from '../leads/format';
import { Panel, Tag } from '../leads/parts';

const FEED = 'https://open.er-api.com/v6/latest/USD';
const CODES = ['INR', 'EUR', 'USD', 'GBP', 'CHF', 'AED', 'AUD', 'CAD', 'SGD', 'THB', 'JPY', 'IDR', 'VND', 'MYR', 'HKD', 'NZD', 'TRY', 'ZAR', 'MXN', 'BRL', 'COP'];

/** For a quick look only. Quotes keep the rate typed into them. */
export default function Currency() {
  const [feed, setFeed] = useState({ status: 'loading' });
  const [from, setFrom] = useState('EUR');
  const [to, setTo] = useState('INR');
  const [amount, setAmount] = useState('1000');

  const load = useCallback(async () => {
    setFeed({ status: 'loading' });
    try {
      const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) });
      const data = await res.json();
      if (data.result !== 'success' || !(data.rates?.INR > 0)) throw new Error('No rates');
      setFeed({ status: 'ready', rates: data.rates, day: new Date(data.time_last_update_unix * 1000).toISOString() });
    } catch {
      setFeed({ status: 'failed' });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const rate = feed.rates && feed.rates[to] / feed.rates[from];
  const typed = Number(amount);
  const result = rate && amount !== '' && typed >= 0 ? (typed * rate).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
  const codes = CODES.filter(c => !feed.rates || feed.rates[c]);
  const choose = (label, value, set) => (
    <select aria-label={label} value={value} onChange={e => set(e.target.value)}>{codes.map(c => <option key={c}>{c}</option>)}</select>
  );

  return (
    <Panel title="Currency converter" action={feed.status === 'ready' && <Tag tone="green">Rates of {shortDate(feed.day)}</Tag>}>
      <div className="v16-money">
        <div>{choose('From', from, setFrom)}<input type="number" min="0" step="any" aria-label="Amount" value={amount} onChange={e => setAmount(e.target.value)} /></div>
        <button type="button" className="v16-btn active" aria-label="Swap currencies" onClick={() => { setFrom(to); setTo(from); }}><ArrowLeftRight size={18} /></button>
        <div>{choose('To', to, setTo)}<output aria-label="Converted amount">{result}</output></div>
      </div>
      <p className="v16-hint" role="status">
        {feed.status === 'loading' && 'Getting today’s rates…'}
        {feed.status === 'ready' && `1 ${from} = ${rate.toFixed(4)} ${to}. For guidance only. `}
        {feed.status === 'failed' && <>Rates could not be loaded. <button type="button" className="v16-link" onClick={load}>Try again</button> </>}
        <a className="v16-link" target="_blank" rel="noopener noreferrer"
          href={`https://www.xe.com/currencyconverter/convert/?${new URLSearchParams({ Amount: amount || 1, From: from, To: to })}`}>Check on xe.com</a>
      </p>
    </Panel>
  );
}
