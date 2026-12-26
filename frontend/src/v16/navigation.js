import {
  BookOpen, BriefcaseBusiness, Calculator, Car, Compass, FileCheck, Globe,
  LayoutGrid, Map, Settings, Users,
} from 'lucide-react';
import { ROLES } from '../constants/roles';
import { NEW_COSTING } from '../constants/features';

// roles: null means everyone who is signed in.
export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard',          icon: LayoutGrid,        path: '/app/dashboard', roles: null },
      { id: 'crm',       label: 'Leads & Clients',    icon: Users,             path: '/app/crm',       roles: ROLES.crm },
      { id: 'planner',   label: 'Trip Planner',       icon: BriefcaseBusiness, path: '/app/planner',   roles: ROLES.planner },
      ...(NEW_COSTING ? [{ id: 'costing', label: 'Trip Costing', icon: Calculator, path: '/app/costing', roles: ROLES.planner }] : []),
      { id: 'itinerary', label: 'Itinerary Designer', icon: BookOpen,          path: '/app/itinerary', roles: ROLES.planner },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'visa',      label: 'Visa & Documents', icon: FileCheck, path: '/app/visa',      roles: ROLES.visa },
      { id: 'transport', label: 'Transport',        icon: Car,       path: '/app/transport', roles: ROLES.transport },
      { id: 'maps',      label: 'Maps & Routes',    icon: Map,       path: '/app/maps',      roles: ROLES.research },
      { id: 'browser',   label: 'Supplier Browser', icon: Globe,     path: '/app/browser',   roles: ROLES.research },
    ],
  },
  {
    label: 'Resources',
    items: [
      { id: 'ai',       label: 'Compass AI', icon: Compass,  path: '/app/ai',       roles: null },
      { id: 'settings', label: 'Settings',   icon: Settings, path: '/app/settings', roles: ROLES.admin },
    ],
  },
];

export const canOpen = (roles, role) => !roles || roles.includes(role);
