import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from './components/ui/sonner';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ROLES } from './constants/roles';
import { NEW_COSTING } from './constants/features';
import Quotations from './pages/Quotations';
import TripPlanner from './pages/TripPlanner';
import PlannerCanvas from './pages/PlannerCanvas';
import AIAssistant from './pages/AIAssistant';
import CompassHub from './pages/CompassHub';
import V16Shell from './v16/V16Shell';
import V16Login from './v16/V16Login';
import V16Dashboard from './v16/dashboard/Dashboard';
import V16Transport from './v16/transport/Transport';
import VisaDesk from './v16/visa/VisaDesk';
import VisaPage from './v16/visa/VisaPage';
import Costing from './v16/costing/Costing';
import Itineraries from './v16/itinerary/Itineraries';
import Suppliers from './v16/suppliers/Suppliers';
import V16Settings from './v16/settings/Settings';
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
  const location = useLocation();
  return (
    <Routes>
      <Route path="/login" element={user && !user.must_change_pin ? <Navigate to="/app/dashboard" replace /> : <V16Login />} />
      <Route path="/app" element={<ProtectedRoute><V16Shell /></ProtectedRoute>}>
        <Route path="dashboard" element={<V16Dashboard />} />
        <Route path="crm" element={<RoleRoute roles={ROLES.crm}><Leads /></RoleRoute>} />
        <Route path="crm/client/:clientId" element={<RoleRoute roles={ROLES.crm}><ClientPage key={location.pathname} /></RoleRoute>} />
        <Route path="crm/lead/:leadId" element={<RoleRoute roles={ROLES.crm}><LeadPage key={location.pathname} /></RoleRoute>} />
        <Route path="quotations"        element={<RoleRoute roles={ROLES.crm}><Quotations /></RoleRoute>} />
        <Route path="planner"           element={<RoleRoute roles={ROLES.planner}><TripPlanner /></RoleRoute>} />
        <Route path="planner/:tripId"   element={<RoleRoute roles={ROLES.planner}><PlannerCanvas /></RoleRoute>} />
        {NEW_COSTING && <Route path="costing" element={<RoleRoute roles={ROLES.planner}><Costing /></RoleRoute>} />}
        <Route path="itinerary" element={<RoleRoute roles={ROLES.planner}><Itineraries /></RoleRoute>} />
        <Route path="visa" element={<RoleRoute roles={ROLES.visa}><VisaDesk /></RoleRoute>} />
        <Route path="visa/:visaId" element={<RoleRoute roles={ROLES.visa}><VisaPage key={location.pathname} /></RoleRoute>} />
        <Route path="transport" element={<RoleRoute roles={ROLES.transport}><V16Transport /></RoleRoute>} />
        <Route path="maps" element={<RoleRoute roles={ROLES.research}><V16Maps /></RoleRoute>} />
        <Route path="browser" element={<RoleRoute roles={ROLES.research}><Suppliers /></RoleRoute>} />
        <Route path="ai" element={<CompassHub />} />
        <Route path="settings" element={<RoleRoute roles={ROLES.admin}><V16Settings /></RoleRoute>} />
        <Route index element={<Navigate to="dashboard" replace />} />
      </Route>
      <Route path="/" element={<Navigate to={user ? '/app/dashboard' : '/login'} replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
          {/* At the bottom, so messages never cover the top bar. */}
          <Toaster position="bottom-center" richColors />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
