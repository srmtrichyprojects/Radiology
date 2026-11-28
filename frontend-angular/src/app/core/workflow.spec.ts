import { getNavItems, getPermissions, isAuthorized, ROLES, OPD_SUBITEMS } from './config/role.config';
import { calculateRoomWaitTimes, sortOperationalQueueRows } from './utils/wait-calculation';

describe('OPD Scheduled Bookings & Queue Priority Workflow (Angular)', () => {
  describe('1. Sidebar Structure & Permissions', () => {
    it('Receptionist has access to opd-booking, opd-checkin, queue-control, and waiting-display', () => {
      const perms = getPermissions(ROLES.RECEPTIONIST);
      expect(perms).toContain('opd-booking');
      expect(perms).toContain('opd-checkin');
      expect(perms).toContain('queue-control');
      expect(perms).toContain('waiting-display');

      expect(isAuthorized(ROLES.RECEPTIONIST, 'opd-booking')).toBe(true);
      expect(isAuthorized(ROLES.RECEPTIONIST, 'opd-checkin')).toBe(true);
      expect(isAuthorized(ROLES.RECEPTIONIST, 'queue-control')).toBe(true);
      expect(isAuthorized(ROLES.RECEPTIONIST, 'waiting-display')).toBe(true);
    });

    it('getNavItems for Receptionist returns opdSubItems with New Booking and Scheduled Check-In', () => {
      const { opdSubItems, navItems } = getNavItems(ROLES.RECEPTIONIST);

      expect(opdSubItems).toBeDefined();
      expect(opdSubItems.length).toBe(2);

      const [newBooking, checkIn] = opdSubItems;
      expect(newBooking.id).toBe('opd-booking');
      expect(newBooking.label).toBe('New Booking');

      expect(checkIn.id).toBe('opd-checkin');
      expect(checkIn.label).toBe('Scheduled Check-In');

      const navIds = navItems.map((n) => n.id);
      expect(navIds).toContain('queue-control');
      expect(navIds).toContain('waiting-display');
    });

    it('Other roles do not get opdSubItems if not permitted', () => {
      const radNav = getNavItems(ROLES.RADIOLOGIST);
      expect(radNav.opdSubItems.length).toBe(0);

      const hodNav = getNavItems(ROLES.HOD);
      expect(hodNav.opdSubItems.length).toBe(0);
    });
  });

  describe('2. Queue Control Operational Priorities & Sorting', () => {
    it('Operational priority ordering is P1 > P2 > P3 > P4', () => {
      const rows = [
        { id: 1, priority: 'P3' as const, status: 'waiting', queueEnteredAt: '2026-09-30T10:00:00Z', createdAt: '2026-09-30T10:00:00Z' },
        { id: 2, priority: 'P1' as const, status: 'waiting', queueEnteredAt: '2026-09-30T10:05:00Z', createdAt: '2026-09-30T10:05:00Z' },
        { id: 3, priority: 'P2' as const, status: 'waiting', queueEnteredAt: '2026-09-30T10:02:00Z', createdAt: '2026-09-30T10:02:00Z' },
        { id: 4, priority: 'P4' as const, status: 'waiting', queueEnteredAt: '2026-09-30T09:50:00Z', createdAt: '2026-09-30T09:50:00Z' },
      ];

      const sorted = sortOperationalQueueRows(rows);
      expect(sorted[0].id).toBe(2); // P1
      expect(sorted[1].id).toBe(3); // P2
      expect(sorted[2].id).toBe(1); // P3
      expect(sorted[3].id).toBe(4); // P4
    });
  describe('3. HOD & Radiologist Investigation Room & Navigation Integrity', () => {
    it('HOD landing page is investigation-room and HOD has access to both investigation-room and radiology dashboard', () => {
      const perms = getPermissions(ROLES.HOD);
      expect(perms).toContain('investigation-room');
      expect(perms).toContain('radiology-resources');
      expect(perms).toContain('radiology-users');
      expect(perms).toContain('radiology-statistics');
      expect(perms).toContain('notifications');

      expect(isAuthorized(ROLES.HOD, 'investigation-room')).toBe(true);
      expect(isAuthorized(ROLES.HOD, 'radiology-resources')).toBe(true);

      const hodNav = getNavItems(ROLES.HOD);
      const hodNavIds = hodNav.navItems.map((n) => n.id);
      expect(hodNavIds).toContain('investigation-room');
      expect(hodNavIds).toContain('notifications');
      expect(hodNav.dashboardSubItems.length).toBe(3);
    });

    it('Radiologist has access to investigation-room but cannot access radiology dashboard resources', () => {
      const perms = getPermissions(ROLES.RADIOLOGIST);
      expect(perms).toContain('investigation-room');
      expect(perms).toContain('notifications');
      expect(perms).not.toContain('radiology-resources');
      expect(perms).not.toContain('radiology-users');

      expect(isAuthorized(ROLES.RADIOLOGIST, 'investigation-room')).toBe(true);
      expect(isAuthorized(ROLES.RADIOLOGIST, 'radiology-resources')).toBe(false);

      const radNav = getNavItems(ROLES.RADIOLOGIST);
      expect(radNav.dashboardSubItems.length).toBe(0);
    });
  });
});
