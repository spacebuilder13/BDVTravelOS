import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Lock, LogOut, Moon, PanelLeft, Search, Settings, Sun, Undo2 } from 'lucide-react';
import { SIDEBAR, TOPBAR } from '../constants/testIds';
import { ROLES, ROLE_LABELS } from '../constants/roles';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useUiVersion } from '../contexts/UiVersionContext';
import { alertsAPI } from '../services/api';
import { AlertsDrawer } from '../components/alerts/AlertsDrawer';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { Emblem, Mountains, Wordmark } from './Brand';
import JumpTo from './JumpTo';
import { NAV_SECTIONS, canOpen } from './navigation';

const DASHBOARD = '/app/dashboard';
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** The dashboard's calendar gets the full width on ordinary laptops, as in the design. */
const menuShownByDefault = (onCalendar, width) => width > 1050 && !(onCalendar && width <= 1658);

function useWindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return online;
}

function Menu({ user, onSignOut }) {
  return (
    <aside className="v16-aside" data-testid="v16-menu">
      <Link to={DASHBOARD} className="v16-brand" aria-label="Blue Diamond Voyage dashboard"><Emblem /><Wordmark /></Link>
      <nav aria-label="Main">
        {NAV_SECTIONS.map(({ label, items }) => {
          const visible = items.filter(i => canOpen(i.roles, user?.role));
          if (!visible.length) return null;
          return (
            <div key={label}>
              <div className="v16-section">{label}</div>
              {visible.map(({ id, label: name, icon: Icon, path }) => (
                <NavLink key={id} to={path} data-testid={SIDEBAR.navItem(id)}
                  className={({ isActive }) => `v16-nav${isActive ? ' active' : ''}`}>
                  <Icon size={18} />{name}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>
      <Mountains />
      {user && (
        <div className="v16-user">
          <span className="v16-avatar">{user.initials || user.name?.charAt(0)}</span>
          <div><b>{user.name}</b><small>{ROLE_LABELS[user.role] || user.role}</small></div>
          <button type="button" className="v16-btn plain" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <Lock size={18} />
          </button>
        </div>
      )}
    </aside>
  );
}

export default function V16Shell() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { setV16 } = useUiVersion();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const width = useWindowWidth();
  const online = useOnline();
  const [menuChoice, setMenuChoice] = useState(null); // null: follow the default for this page and width
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  // The wide agenda leaves room for the menu; the calendar needs the full width.
  const onCalendar = pathname === DASHBOARD && !search.includes('view=agenda');
  const overlay = width <= 1050;
  const menuOpen = menuChoice ?? menuShownByDefault(onCalendar, width);

  // Close the phone menu after each move, and let the dashboard use its own default.
  useEffect(() => { if (overlay) setMenuChoice(null); }, [pathname, overlay]);
  useEffect(() => { setMenuChoice(null); }, [onCalendar]);

  useEffect(() => {
    if (!overlay || !menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuChoice(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, menuOpen]);

  // Capture phase: the current dashboard has its own Ctrl K box.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const loadUnread = useCallback(async () => {
    try { setUnread((await alertsAPI.unreadCount()).data?.count || 0); } catch { /* keep the last count */ }
  }, []);
  useEffect(() => {
    loadUnread();
    const timer = setInterval(loadUnread, 60000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  const signOut = () => { logout(); navigate('/login'); };

  return (
    <div className={`v16-shell${menuOpen ? ' menu-open' : ''}`}>
      {menuOpen && overlay && <div className="v16-scrim" onClick={() => setMenuChoice(null)} />}
      {menuOpen && <Menu user={user} onSignOut={signOut} />}

      <div className="v16-body">
        <header className="v16-top">
          <div className="v16-row">
            {(!menuOpen || overlay) && <Link to={DASHBOARD} aria-label="Blue Diamond Voyage dashboard"><Emblem /></Link>}
            <button type="button" className="v16-btn plain" data-testid={SIDEBAR.toggle} aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Hide menu' : 'Show menu'} onClick={() => setMenuChoice(!menuOpen)}>
              <PanelLeft size={18} />
            </button>
            <button type="button" className="v16-btn v16-search" aria-label="Search clients, trips or tools"
              onClick={() => setSearchOpen(true)}>
              <Search size={18} /><span>Search clients, trips or tools</span><kbd>{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
          </div>
          <div className="v16-row">
            {!online && <span className="v16-offline" role="status" data-testid={TOPBAR.internetStatus}>Offline</span>}
            <button type="button" className="v16-btn v16-theme" data-testid="theme-toggle-btn" onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
              {isDark ? <Sun size={18} /> : <Moon size={18} />}<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
            </button>
            <button type="button" className="v16-btn plain v16-bell" data-testid="topbar-bell-btn"
              aria-label={unread ? `Alerts, ${unread} unread` : 'Alerts'}
              onClick={() => { setAlertsOpen(true); loadUnread(); }}>
              <Bell size={18} />
              {unread > 0 && <span data-testid="alerts-unread-badge">{unread > 99 ? '99+' : unread}</span>}
            </button>
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="v16-btn active" data-testid={TOPBAR.userMenu} aria-label="Your account">
                    {user.initials || user.name?.charAt(0)}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="v16-menu">
                  <div className="v16-menu-name"><b>{user.name}</b><small>{ROLE_LABELS[user.role] || user.role}</small></div>
                  <DropdownMenuSeparator />
                  {canOpen(ROLES.admin, user.role) && (
                    <DropdownMenuItem onClick={() => navigate('/app/settings')}><Settings size={16} />Settings</DropdownMenuItem>
                  )}
                  <DropdownMenuItem data-testid="v16-switch-back" onClick={() => setV16(false)}>
                    <Undo2 size={16} />Back to the current version
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={signOut}><LogOut size={16} />Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>
        <main className="v16-page"><Outlet /></main>
      </div>

      <JumpTo open={searchOpen} onOpenChange={setSearchOpen} />
      <AlertsDrawer open={alertsOpen} onClose={() => setAlertsOpen(false)} onCountChange={setUnread} />
    </div>
  );
}
