import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from './components/ui/sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { UiVersionProvider, useUiVersion } from './contexts/UiVersionContext';
import { ROLES } from './constants/roles';
import AppShell from './components/AppShell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CRM from './pages/CRM';
import ClientProfile from './pages/ClientProfile';
import Quotations from './pages/Quotations';
import TripPlanner from './pages/TripPlanner';
import PlannerCanvas from './pages/PlannerCanvas';
import Visa from './pages/Visa';
import Maps from './pages/Maps';
import Transport from './pages/Transport';
import Browser from './pages/Browser';
import Settings from './pages/Settings';
import AIAssistant from './pages/AIAssistant';
import CompassHub from './pages/CompassHub';
import ItineraryDesigner from './pages/ItineraryDesigner';
import ComingSoon from './pages/ComingSoon';
import V16Shell from './v16/V16Shell';
import V16Login from './v16/V16Login';
import V16Dashboard from './v16/dashboard/Dashboard';
import V16Transport from './v16/transport/Transport';
import V16Maps from './v16/maps/Maps';
import Leads from './v16/leads/Leads';
import LeadPage from './v16/leads/LeadPage';
import ClientPage from './v16/leads/ClientPage';
import './App.css';
import './v16/v16.css';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[var(--app-bg)]">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-4"
            style={{borderColor: 'var(--brand-accent)', borderTopColor: 'transparent'}} />
          <p className="text-sm text-gray-500">Loading BDV TravelOS...</p>
        </div>
      </div>
    );
  }
  if (!user || user.must_change_pin) return <Navigate to="/login" replace />;
  return children;
}

// This only stops a typed address from opening a screen the menu hides; the
// server enforces the roles.
function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/app/dashboard" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  const { isV16 } = useUiVersion();
  const location = useLocation();
  const Shell = isV16 ? V16Shell : AppShell;
  const SignIn = isV16 ? V16Login : Login;
  return (
    <Routes>
      <Route path="/login" element={user && !user.must_change_pin ? <Navigate to="/app/dashboard" replace /> : <SignIn />} />
      <Route path="/app" element={<ProtectedRoute><Shell /></ProtectedRoute>}>
        <Route path="dashboard" element={isV16 ? <V16Dashboard /> : <Dashboard />} />
        <Route path="crm" element={<RoleRoute roles={ROLES.crm}>{isV16 ? <Leads /> : <CRM />}</RoleRoute>} />
        <Route path="crm/client/:clientId" element={<RoleRoute roles={ROLES.crm}>{isV16 ? <ClientPage key={location.pathname} /> : <ClientProfile />}</RoleRoute>} />
        <Route path="crm/lead/:leadId" element={<RoleRoute roles={ROLES.crm}>{isV16 ? <LeadPage key={location.pathname} /> : <Navigate to="/app/crm" replace />}</RoleRoute>} />
        <Route path="quotations"        element={<RoleRoute roles={ROLES.crm}><Quotations /></RoleRoute>} />
        <Route path="planner"           element={<RoleRoute roles={ROLES.planner}><TripPlanner /></RoleRoute>} />
        <Route path="planner/:tripId"   element={<RoleRoute roles={ROLES.planner}><PlannerCanvas /></RoleRoute>} />
        <Route path="itinerary" element={<RoleRoute roles={ROLES.planner}><ItineraryDesigner /></RoleRoute>} />
        <Route path="visa" element={<RoleRoute roles={ROLES.visa}><Visa /></RoleRoute>} />
        <Route path="transport" element={<RoleRoute roles={ROLES.transport}>{isV16 ? <V16Transport /> : <Transport />}</RoleRoute>} />
        <Route path="maps" element={<RoleRoute roles={ROLES.research}>{isV16 ? <V16Maps /> : <Maps />}</RoleRoute>} />
        <Route path="browser" element={<RoleRoute roles={ROLES.research}><Browser /></RoleRoute>} />
        <Route path="training" element={<ComingSoon module="Training" />} />
        <Route path="ai" element={<CompassHub />} />
        <Route path="settings" element={<RoleRoute roles={ROLES.admin}><Settings /></RoleRoute>} />
        <Route index element={<Navigate to="dashboard" replace />} />
      </Route>
      <Route path="/" element={<Navigate to={user ? '/app/dashboard' : '/login'} replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

// In V16, messages appear at the bottom so they never cover the top bar.
function Messages() {
  const { isV16 } = useUiVersion();
  return <Toaster position={isV16 ? 'bottom-center' : 'top-right'} richColors />;
}

function App() {
  return (
    <ThemeProvider>
      <UiVersionProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
            <Messages />
          </BrowserRouter>
        </AuthProvider>
      </UiVersionProvider>
    </ThemeProvider>
  );
}

export default App;
