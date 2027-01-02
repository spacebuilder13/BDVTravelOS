// Which roles may open each area. The server enforces the same lists for
// changes (WRITE_ROLE_POLICY in backend/server.py).
export const ROLES = {
  crm:       ['admin', 'sales', 'operations'],
  planner:   ['admin', 'sales'],
  visa:      ['admin', 'operations', 'sales'],
  transport: ['admin', 'operations'],
  research:  ['admin', 'sales', 'operations'],
  admin:     ['admin'],
};

export const ROLE_LABELS = {
  admin:      'Administrator',
  sales:      'Sales',
  operations: 'Operations',
  accounts:   'Accounts',
  tour_guide: 'Tour Guide',
};
