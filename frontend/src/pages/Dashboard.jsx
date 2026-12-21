import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { enquiriesAPI, dashboardAPI } from '../services/api';
import AlertsPanel from '../components/dashboard/AlertsPanel';
import WorldClockWidget from '../components/dashboard/WorldClockWidget';
import CurrencyConverterWidget from '../components/dashboard/CurrencyConverterWidget';
import UpcomingDeparturesWidget from '../components/dashboard/UpcomingDeparturesWidget';
import WhatsAppTemplatesPanel from '../components/dashboard/WhatsAppTemplatesPanel';
import NewEnquiryModal, { createEnquiry } from '../components/dashboard/NewEnquiryModal';
import { CompassCommandBar } from '../components/dashboard/CompassCommandBar';
import { LEAD_STAGES } from '../constants/stages';
import { RefreshCw, Plus, Users, ChevronRight, MessageCircle } from 'lucide-react';
import { DASHBOARD } from '../constants/testIds';

/*
 * Dashboard — Travel Desk spec (17 Dec 2026).
 * One screen for today's work: Enquiries (newest first), World clock,
 * Currency converter, Alerts & reminders, Upcoming departures (from Transport),
 * plus a WhatsApp button that opens the template panel.
 */

/* ─── Constants ─────────────────────────────────────────────────────────────── */
const STAGE_PILLS = [
  { id: 'New',       color: '#4aa3ff', bg: 'rgba(74,163,255,0.14)'  },
  { id: 'Qualified', color: '#a78bfa', bg: 'rgba(167,139,250,0.14)' },
  { id: 'Quoted',    color: '#e8a830', bg: 'rgba(232,168,48,0.14)'  },
  { id: 'Follow-up', color: '#fb923c', bg: 'rgba(251,146,60,0.14)'  },
  { id: 'Converted', color: '#4ade80', bg: 'rgba(74,222,128,0.14)'  },
  { id: 'Lost',      color: '#f87171', bg: 'rgba(248,113,113,0.14)' },
];

/* ─── Helpers ───────────────────────────────────────────────────────────────── */
function getStageStyle(stage) {
  return STAGE_PILLS.find(s => s.id === stage) || { color: '#a0b4d0', bg: 'rgba(160,180,208,0.14)' };
}

function formatDate(d) {
  if (!d) return null;
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
  } catch { return null; }
}

function SectionTitle({ children }) {
  return (
    <p className="text-[11px] uppercase tracking-[0.22em] font-semibold mb-2" style={{ color: 'var(--app-muted)' }}>
      {children}
    </p>
  );
}

/* ─── Main Dashboard ─────────────────────────────────────────────────────────── */
export default function Dashboard() {
  const { user }    = useAuth();
  const navigate    = useNavigate();
  const [enquiries, setEnquiries] = useState([]);
  const [alerts,    setAlerts   ] = useState(null);
  const [loading,   setLoading  ] = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [refreshKey,setRefreshKey]= useState(0);
  const [showNewEnquiry, setShowNewEnquiry] = useState(false);
  const [showWhatsApp,   setShowWhatsApp  ] = useState(false);
  const [activeStage, setActiveStage] = useState('All');

  /* ── Data loading ── */
  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      const [enqRes, alertsRes] = await Promise.all([
        enquiriesAPI.list(),
        dashboardAPI.alerts(),
      ]);
      setEnquiries(enqRes.data);
      setAlerts(alertsRes.data);
      setRefreshKey(k => k + 1);
    } catch {
      if (!silent) toast.error('Failed to load dashboard data');
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  /* ── Handlers ── */
  const handleNewEnquiry = async (data) => {
    try {
      await createEnquiry(data);
      toast.success('Enquiry created!');
      setShowNewEnquiry(false);
      loadData(true);
    } catch { toast.error('Failed to create enquiry'); }
  };

  /* ── Derived data ── */
  const stages = LEAD_STAGES?.map(s => s.id) || ['New','Qualified','Quoted','Follow-up','Converted','Lost'];
  const stageCounts = stages.reduce((acc, s) => ({ ...acc, [s]: enquiries.filter(e => e.pipeline_stage === s).length }), {});
  const totalCount  = enquiries.length;

  // Newest first (spec), whatever order the API returns.
  const filteredEnquiries = (activeStage === 'All'
    ? enquiries
    : enquiries.filter(e => e.pipeline_stage === activeStage)
  ).slice().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const greeting = new Date().getHours() < 12 ? 'Good morning'
    : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  /* ── Loading state ── */
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div
            className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-3"
            style={{ borderColor: 'var(--cta)', borderTopColor: 'transparent' }}
          />
          <p className="text-sm" style={{ color: 'var(--app-muted)' }}>Loading dashboard…</p>
        </div>
      </div>
    );
  }

  /* ── Render ── */
  return (
    <div className="space-y-5 pb-8" data-testid="dashboard-root">

      {/* ══════ Header ══════════════════════════════════════════════════════ */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--cta)' }}>
            {greeting}, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--app-muted)' }}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 pt-1">
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="w-9 h-9 flex items-center justify-center rounded border transition-colors disabled:opacity-40"
            style={{ color: 'var(--app-muted)', border: '1px solid var(--stroke)', borderRadius: '4px' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--cta-5)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
            title="Refresh dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowWhatsApp(true)}
            data-testid="dashboard-whatsapp-btn"
            className="flex items-center gap-2 h-9 px-4 rounded text-sm font-semibold"
            style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success)', border: '1px solid var(--success)', borderRadius: '4px' }}
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </button>
          <button
            onClick={() => setShowNewEnquiry(true)}
            data-testid={DASHBOARD.newEnquiryBtn}
            className="hud-btn hud-btn-primary flex items-center gap-2 h-9 px-4"
          >
            <Plus className="w-4 h-4" /> New enquiry
          </button>
        </div>
      </div>

      {/* ══════ Compass search ══════════════════════════════════════════════ */}
      <CompassCommandBar
        enquiries={enquiries}
        onAction={(id) => {
          if      (id === 'new_enquiry') setShowNewEnquiry(true);
          else if (id === 'new_quote')   navigate('/app/planner');
          else if (id === 'new_visa')    navigate('/app/visa');
        }}
      />

      {/* ══════ World clock + Currency converter ════════════════════════════ */}
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 lg:col-span-6">
          <WorldClockWidget />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <CurrencyConverterWidget />
        </div>
      </div>

      {/* ══════ Enquiries + Alerts & reminders ══════════════════════════════ */}
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-12 xl:col-span-8" data-testid="enquiries-widget">
          <SectionTitle>Enquiries</SectionTitle>
              <div className="hud-panel overflow-hidden">
              {/* Pipeline pills */}
              <div className="p-4" style={{ borderBottom: '1px solid var(--stroke-soft)' }}>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* All pill */}
                  <button
                    data-testid="stage-pill-all"
                    onClick={() => setActiveStage('All')}
                    className="flex items-center gap-1.5 px-3.5 h-8 rounded-full text-xs font-medium border transition-colors duration-150"
                    style={{
                      borderColor:     activeStage === 'All' ? 'var(--cta)' : 'var(--stroke)',
                      backgroundColor: activeStage === 'All' ? 'var(--cta-10)' : 'transparent',
                      color:           activeStage === 'All' ? 'var(--cta)' : 'var(--app-muted)',
                    }}
                  >
                    All
                    <span
                      className="min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                      style={{
                        backgroundColor: activeStage === 'All' ? 'var(--cta)' : 'var(--surface-3)',
                        color:           activeStage === 'All' ? 'var(--app-bg)'   : 'var(--app-muted)',
                      }}
                    >
                      {totalCount}
                    </span>
                  </button>

                  {stages.map(stage => {
                    const sp = STAGE_PILLS.find(s => s.id === stage) || { color: '#a0b4d0', bg: 'rgba(160,180,208,0.12)' };
                    const isActive = activeStage === stage;
                    return (
                      <button
                        key={stage}
                        data-testid={`stage-pill-${stage.toLowerCase()}`}
                        onClick={() => setActiveStage(s => s === stage ? 'All' : stage)}
                        className="flex items-center gap-1.5 px-3.5 h-8 rounded-full text-xs font-medium border transition-colors duration-150"
                        style={{
                          borderColor:     isActive ? sp.color : 'var(--stroke)',
                          backgroundColor: isActive ? sp.bg    : 'transparent',
                          color:           isActive ? sp.color : 'var(--app-muted)',
                        }}
                      >
                        {stage}
                        <span
                          className="min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                          style={{
                            backgroundColor: isActive ? sp.bg : 'var(--surface-3)',
                            color:           isActive ? sp.color : 'var(--app-muted)',
                          }}
                        >
                          {stageCounts[stage] || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lead list */}
              <div>
                <div
                  className="flex items-center justify-between px-4 py-2.5"
                  style={{ borderBottom: '1px solid var(--stroke-soft)' }}
                >
                  <p className="text-sm font-semibold" style={{ color: 'var(--app-fg)' }}>
                    {activeStage === 'All' ? 'Newest first' : `${activeStage}, newest first`}
                    <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--app-muted)' }}>
                      ({filteredEnquiries.length})
                    </span>
                  </p>
                  <button
                    onClick={() => navigate('/app/crm')}
                    className="text-xs flex items-center gap-1 transition-colors"
                    style={{ color: 'var(--app-muted)' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--cta)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--app-muted)'}
                  >
                    View in CRM <ChevronRight className="w-3 h-3" />
                  </button>
                </div>

                {filteredEnquiries.length === 0 ? (
                  <div className="flex flex-col items-center py-12 text-center">
                    <Users className="w-7 h-7 mb-2" style={{ color: 'var(--app-muted)', opacity: 0.35 }} />
                    <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
                      No leads {activeStage === 'All' ? 'in pipeline' : `in ${activeStage} stage`}
                    </p>
                  </div>
                ) : (
                  <div>
                    {filteredEnquiries.slice(0, 10).map(enq => {
                      const sp = getStageStyle(enq.pipeline_stage);
                      return (
                        <div
                          key={enq.id}
                          className="flex items-center px-4 py-3 cursor-pointer"
                          style={{ borderBottom: '1px solid var(--stroke-soft)', transition: 'background-color 100ms ease, box-shadow 100ms ease' }}
                          onClick={() => navigate('/app/crm')}
                          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--cta-5)'; e.currentTarget.style.boxShadow = 'inset 3px 0 0 var(--cta)'; }}
                          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent';           e.currentTarget.style.boxShadow = 'none'; }}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold truncate" style={{ color: 'var(--app-fg)' }}>
                                {enq.client_name}
                              </p>
                              <span
                                className="text-[9px] px-2 py-0.5 rounded-full font-semibold flex-shrink-0"
                                style={{ backgroundColor: sp.bg, color: sp.color }}
                              >
                                {enq.pipeline_stage}
                              </span>
                            </div>
                            <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                              {enq.destination}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 flex-shrink-0 ml-4">
                            {enq.travel_date && (
                              <p className="text-xs font-mono hidden sm:block" style={{ color: 'var(--app-muted)' }}>
                                {formatDate(enq.travel_date)}
                              </p>
                            )}
                            {(enq.pax_adults || enq.pax_children) && (
                              <p className="text-xs font-mono hidden md:block" style={{ color: 'var(--app-muted)' }}>
                                {enq.pax_adults || 0}A {enq.pax_children || 0}C
                              </p>
                            )}
                            <ChevronRight className="w-3.5 h-3.5" style={{ color: 'var(--app-muted)' }} />
                          </div>
                        </div>
                      );
                    })}
                    {filteredEnquiries.length > 10 && (
                      <div className="px-4 py-3 flex justify-center">
                        <button
                          onClick={() => navigate('/app/crm')}
                          className="text-xs flex items-center gap-1 transition-colors"
                          style={{ color: 'var(--app-muted)' }}
                          onMouseEnter={e => e.currentTarget.style.color = 'var(--cta)'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--app-muted)'}
                        >
                          View {filteredEnquiries.length - 10} more in CRM <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              </div>
        </div>

        <div className="col-span-12 xl:col-span-4 flex flex-col">
          <SectionTitle>Alerts &amp; reminders</SectionTitle>
          <div className="flex-1 min-h-0">
            <AlertsPanel alerts={alerts} />
          </div>
        </div>
      </div>

      {/* ══════ Upcoming departures (Transport) ═════════════════════════════ */}
      <UpcomingDeparturesWidget key={refreshKey} />

      {/* Modals */}
      <NewEnquiryModal
        open={showNewEnquiry}
        onClose={() => setShowNewEnquiry(false)}
        onSubmit={handleNewEnquiry}
      />
      <WhatsAppTemplatesPanel
        open={showWhatsApp}
        onClose={() => setShowWhatsApp(false)}
        enquiries={enquiries}
      />
    </div>
  );
}
