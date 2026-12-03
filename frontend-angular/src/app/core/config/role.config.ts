export const ROLES = {
  RECEPTIONIST: 'Receptionist',
  RADIOLOGIST: 'Radiologist',
  HOD: 'HOD',
  ADMIN: 'Admin',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES] | 'Administrator';

export interface NavItem {
  id: string;
  label: string;
  iconName?: string;
  route?: string;
}

export const ROLE_CONFIG: Record<string, { permissions: string[]; landingPage: string }> = {
  [ROLES.RECEPTIONIST]: {
    permissions: [
      'opd-booking',
      'opd-checkin',
      'queue-control',
      'waiting-display',
    ],
    landingPage: 'opd-booking',
  },
  [ROLES.RADIOLOGIST]: {
    permissions: ['investigation-room', 'notifications'],
    landingPage: 'investigation-room',
  },
  [ROLES.HOD]: {
    permissions: [
      'investigation-room',
      'radiology-resources',
      'radiology-users',
      'radiology-statistics',
      'notifications',
    ],
    landingPage: 'investigation-room',
  },
  [ROLES.ADMIN]: {
    permissions: [
      'admin-dashboard',
      'admin-resources',
      'admin-duration',
      'admin-users',
      'admin-status',
      'admin-worklog',
      'admin-overview',
      'queue-control',
      'notifications',
    ],
    landingPage: 'admin-module/dashboard',
  },
};

export function getPermissions(role?: string | null): string[] {
  if (!role) return [];
  const cleanRole = role === 'Administrator' ? 'Admin' : role;
  return ROLE_CONFIG[cleanRole]?.permissions || [];
}

export function getLandingPage(role?: string | null): string {
  if (!role) return 'login';
  const cleanRole = role === 'Administrator' ? 'Admin' : role;
  return ROLE_CONFIG[cleanRole]?.landingPage || 'login';
}

export function isAuthorized(role: string | null | undefined, pageId: string): boolean {
  if (!role) return false;
  const perms = getPermissions(role);
  return perms.includes(pageId);
}

export function isLoginableRole(role?: string | null): boolean {
  if (!role) return false;
  const clean = String(role).trim();
  if (clean === 'Administrator' || clean === 'Admin') return true;
  return Object.values(ROLES).includes(clean as any);
}

export const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'opd-booking', label: 'OPD Booking', route: '/opd-booking' },
  { id: 'admin-dashboard', label: 'Admin Dashboard', route: '/admin-dashboard' },
  { id: 'queue-control', label: 'Queue Control', route: '/queue-control' },
  { id: 'investigation-room', label: 'Investigation Room', route: '/investigation-room' },
  { id: 'waiting-display', label: 'Waiting Display', route: '/waiting-display' },
  { id: 'notifications', label: 'Notifications', route: '/notifications' },
];

export const ADMIN_SUBITEMS: NavItem[] = [
  { id: 'admin-resources', label: 'Resources', route: '/admin-module/resources' },
  { id: 'admin-users', label: 'Users', route: '/admin-module/users' },
  { id: 'admin-duration', label: 'Duration', route: '/admin-module/duration' },
  { id: 'admin-status', label: 'Status', route: '/admin-module/status' },
  { id: 'admin-worklog', label: 'WorkLog', route: '/admin-module/worklog' },
  { id: 'admin-overview', label: 'Overview', route: '/admin-module/overview' },
];

export const DASHBOARD_SUBITEMS: NavItem[] = [
  { id: 'radiology-resources', label: 'Resources', route: '/radiology-resources' },
  { id: 'radiology-users', label: 'User Management', route: '/radiology-users' },
  { id: 'radiology-statistics', label: 'Registration Statistics', route: '/radiology-statistics' },
];

export const OPD_SUBITEMS: NavItem[] = [
  { id: 'opd-booking', label: 'New Booking', route: '/opd-booking' },
  { id: 'opd-checkin', label: 'Scheduled Check-In', route: '/opd-checkin' },
];

export function getNavItems(role?: string | null) {
  const perms = getPermissions(role);

  const navItems = ALL_NAV_ITEMS.filter((item) => perms.includes(item.id));
  const dashboardSubItems = DASHBOARD_SUBITEMS.filter((item) => perms.includes(item.id));
  const adminSubItems = ADMIN_SUBITEMS.filter((item) => perms.includes(item.id));
  const opdSubItems = OPD_SUBITEMS.filter((item) => perms.includes(item.id));

  return { navItems, dashboardSubItems, adminSubItems, opdSubItems };
}
