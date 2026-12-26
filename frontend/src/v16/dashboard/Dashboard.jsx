import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ROLES } from '../../constants/roles';
import { useAuth } from '../../contexts/AuthContext';
import { alertsAPI, dashboardAPI } from '../../services/api';
import WhatsAppPicker from '../leads/WhatsAppPicker';
import { firstWord } from '../leads/format';
import { PageHead } from '../leads/parts';
import { canOpen } from '../navigation';
import Agenda from './Agenda';
import Calendar from './Calendar';
import Currency from './Currency';
import Split from './Split';
import TaskForm from './TaskForm';
import WorldClock from './WorldClock';
import { indiaToday, isDay, monthGrid, show } from './days';

const REFRESH = 60000;

/** Items for the whole month on show. Refreshes quietly, so new work appears without a reload. */
function useAgenda(month) {
  const [state, setState] = useState({ status: 'loading', items: [] });
  const latest = useRef(0);
  const load = useCallback(async (quiet) => {
    const turn = ++latest.current;
    if (!quiet) setState(s => ({ ...s, status: 'loading', items: [] }));
    const days = monthGrid(`${month}-01`);
    try {
      const { data } = await dashboardAPI.agenda(days[0], days[days.length - 1]);
      if (turn === latest.current) setState({ status: 'ready', items: data.items, earlier: data.earlier_overdue });
    } catch {
      if (turn === latest.current && !quiet) setState({ status: 'failed', items: [] });
    }
  }, [month]);
  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(true), REFRESH);
    return () => { clearInterval(timer); latest.current += 1; };
  }, [load]);
  return { ...state, load };
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [today, setToday] = useState(indiaToday);
  const [view, setView] = useState(() => (window.innerWidth <= 600 ? 'week' : 'month'));
  const [service, setService] = useState('');
  const [tab, setTab] = useState('all');
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setToday(indiaToday()), REFRESH);
    return () => clearInterval(timer);
  }, []);

  // The day and the wide agenda live in the address, so Back returns to them.
  const day = isDay(params.get('day')) ? params.get('day') : today;
  const full = params.get('view') === 'agenda';
  const go = (nextDay, nextFull = full) => setParams({
    ...(nextDay !== today && { day: nextDay }), ...(nextFull && { view: 'agenda' }),
  }, { replace: nextFull === full });
  const pickDay = (next, nextTab = 'all') => { setService(''); setTab(nextTab); go(next); };

  const { status, items, earlier, load } = useAgenda(day.slice(0, 7));
  const byDay = useMemo(() => {
    const map = {};
    items.forEach(i => { (map[i.date] ||= []).push(i); });
    return map;
  }, [items]);

  const finish = async (item) => {
    try {
      await alertsAPI.dismiss(item.id.slice('task:'.length));
      toast.success('Task done');
    } catch {
      toast.error('Could not mark the task done. Please try again.');
    }
    load(true);
  };

  const sells = canOpen(ROLES.crm, user?.role);
  const agenda = (
    <Agenda day={day} items={byDay[day] || []} status={status} role={user?.role} full={full} onFull={next => go(day, next)}
      service={service} onService={setService} tab={tab} onTab={setTab}
      earlier={day === today ? earlier : null} onEarlier={() => pickDay(earlier.latest_day, 'urgent')}
      onDone={finish} onRetry={() => load()} />
  );

  return (
    <div data-testid="v16-dashboard">
      <PageHead title={`Welcome, ${firstWord(user?.name)}`} hint={`${show(today, 'EEEE, d MMMM yyyy')} · India time`}>
        {sells && <button type="button" className="v16-btn whatsapp" onClick={() => setDialog('whatsapp')}><MessageCircle size={18} />WhatsApp</button>}
        {sells && <button type="button" className="v16-btn primary" onClick={() => navigate('/app/crm', { state: { newEnquiry: true } })}><Plus size={18} />New enquiry</button>}
      </PageHead>
      {full ? (
        <>
          <div className="v16-full-tools"><button type="button" className="v16-btn active" onClick={() => setDialog('task')}><Plus size={18} />Add task</button></div>
          {agenda}
        </>
      ) : (
        <>
          <Split>
            <Calendar day={day} today={today} byDay={byDay} ready={status === 'ready'} view={view} onView={setView}
              onDay={d => pickDay(d)} service={service} onService={s => { setService(s); setTab('all'); }} onAdd={() => setDialog('task')} />
            {agenda}
          </Split>
          <div className="v16-two v16-tools"><WorldClock /><Currency /></div>
        </>
      )}
      {dialog === 'task' && <TaskForm day={day} canLink={sells} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load(true); }} />}
      {dialog === 'whatsapp' && <WhatsAppPicker onClose={() => setDialog(null)} />}
    </div>
  );
}
