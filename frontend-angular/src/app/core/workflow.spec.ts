/// <reference types="jasmine" />
// Angular/Jasmine test file - Testing OPD workflow and queue control logic
// Uses Jasmine testing framework (describe, it, expect are globally available)

import { getNavItems, getPermissions, isAuthorized, ROLES, OPD_SUBITEMS } from './config/role.config';
import {
  calculateRoomWaitTimes,
  calculateQueueWaitTimes,
  sortOperationalQueueRows,
  getReadableRoomName,
  BIO_BREAK_DURATION_MINUTES,
  BIO_BREAK_DURATION_SECONDS,
  DEFAULT_TURNOVER_MINUTES,
} from './utils/wait-calculation.util';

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

    it('Prioritizes P1 emergency over P3 routine even among active patients while preserving status precedence', () => {
      const rows = [
        { id: 'T-001', tokenNumber: 'T-001', priority: 'P3', status: 'active', createdAt: '2026-11-29T08:00:00Z' },
        { id: 'T-012', tokenNumber: 'T-012', priority: 'P1', status: 'active', createdAt: '2026-11-29T08:30:00Z' },
        { id: 'T-003', tokenNumber: 'T-003', priority: 'P1', status: 'called', createdAt: '2026-11-29T08:15:00Z' },
        { id: 'T-024', tokenNumber: 'T-024', priority: 'P2', status: 'waiting', createdAt: '2026-11-29T08:20:00Z' },
      ];

      const sorted = sortOperationalQueueRows(rows);
      expect(sorted[0].id).toBe('T-012'); // Active P1 (Emergency) must be above Active P3
      expect(sorted[1].id).toBe('T-001'); // Active P3 (Routine)
      expect(sorted[2].id).toBe('T-003'); // Called P1
      expect(sorted[3].id).toBe('T-024'); // Waiting P2
    });

    it('Preserves existing waiting order (FIFO) for patients with the same priority', () => {
      const rows = [
        { id: 'A', priority: 'P1', status: 'waiting', queueEnteredAt: '2026-11-29T09:10:00Z' },
        { id: 'B', priority: 'P1', status: 'waiting', queueEnteredAt: '2026-11-29T09:05:00Z' },
        { id: 'C', priority: 'P2', status: 'waiting', queueEnteredAt: '2026-11-29T09:00:00Z' },
      ];

      const sorted = sortOperationalQueueRows(rows);
      expect(sorted[0].id).toBe('B'); // P1 arrived at 09:05
      expect(sorted[1].id).toBe('A'); // P1 arrived at 09:10
      expect(sorted[2].id).toBe('C'); // P2 arrived at 09:00
    });

    it('Sorts called tokens by priority P1 > P2 > P3 > P4', () => {
      const rows = [
        { id: 'C3', priority: 'P3', status: 'called', createdAt: '2026-11-29T08:00:00Z' },
        { id: 'C1', priority: 'P1', status: 'called', createdAt: '2026-11-29T08:10:00Z' },
        { id: 'C2', priority: 'P2', status: 'called', createdAt: '2026-11-29T08:05:00Z' },
      ];

      const sorted = sortOperationalQueueRows(rows);
      expect(sorted[0].id).toBe('C1'); // P1
      expect(sorted[1].id).toBe('C2'); // P2
      expect(sorted[2].id).toBe('C3'); // P3
    });

    it('Handles priority strings with case insensitivity and descriptive labels', () => {
      const rows = [
        { id: 1, priority: 'P3 - ROUTINE', status: 'waiting', createdAt: '2026-11-29T08:00:00Z' },
        { id: 2, priority: 'p1', status: 'waiting', createdAt: '2026-11-29T08:05:00Z' },
        { id: 3, priority: 'P2 - CLINICAL', status: 'waiting', createdAt: '2026-11-29T08:02:00Z' },
      ];

      const sorted = sortOperationalQueueRows(rows);
      expect(sorted[0].id).toBe(2); // p1
      expect(sorted[1].id).toBe(3); // P2
      expect(sorted[2].id).toBe(1); // P3
    });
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

  describe('5. Queue Control Patient Transfer & Room Display Names', () => {
    it('getReadableRoomName maps technical room codes and IDs to human-readable names', () => {
      expect(getReadableRoomName('CT301')).toBe('CT Scan Room 1');
      expect(getReadableRoomName('room-ct301')).toBe('CT Scan Room 1');

      expect(getReadableRoomName('DOP601')).toBe('Doppler Room 1');
      expect(getReadableRoomName('room-dop601')).toBe('Doppler Room 1');

      expect(getReadableRoomName('MAM501')).toBe('Mammography Room 1');
      expect(getReadableRoomName('room-mam501')).toBe('Mammography Room 1');

      expect(getReadableRoomName('MRI401')).toBe('MRI Room 1');
      expect(getReadableRoomName('room-mri401')).toBe('MRI Room 1');

      expect(getReadableRoomName('USG101')).toBe('Ultrasound Room 1');
      expect(getReadableRoomName('room-usg101')).toBe('Ultrasound Room 1');

      expect(getReadableRoomName('X-Ray Room 1')).toBe('X-Ray Room 1');
      expect(getReadableRoomName('room-xray201')).toBe('X-Ray Room 1');
    });

    it('Correctly identifies identical room transfer attempts', () => {
      const patient = {
        tokenNumber: 'CT-002',
        patientName: 'dp',
        roomId: 'room-ct301',
        room: 'CT Scan Room 1',
      };

      const isSameRoomCheck = (targetRoomId: string) => {
        const pRoomId = patient.roomId;
        const pRoomName = getReadableRoomName(patient.room);
        const targetRoomName = getReadableRoomName(targetRoomId);
        return pRoomId === targetRoomId || pRoomName === targetRoomName;
      };

      // Same room (by ID and by code)
      expect(isSameRoomCheck('room-ct301')).toBe(true);
      expect(isSameRoomCheck('CT301')).toBe(true);
      expect(isSameRoomCheck('CT Scan Room 1')).toBe(true);

      // Different room
      expect(isSameRoomCheck('room-mri401')).toBe(false);
      expect(isSameRoomCheck('MRI401')).toBe(false);
      expect(isSameRoomCheck('MRI Room 1')).toBe(false);
    });
  });

  describe('6. Doctor Bio Break Duration & Waiting-Time Calculations', () => {
    it('Defines central Bio Break duration as exactly 15 minutes (900 seconds)', () => {
      expect(BIO_BREAK_DURATION_MINUTES).toBe(15);
      expect(BIO_BREAK_DURATION_SECONDS).toBe(900);
    });

    it('Adds 15-minute Bio Break delay to estimated waiting times of affected waiting patients', () => {
      // 1 active token (started now, 15 min duration) + 1 waiting token
      const baseTime = Date.now();
      const tokens = [
        {
          id: 'tok-active',
          room_id: 'room-xray201',
          status: 'active',
          time_started: new Date(baseTime).toISOString(),
          estimated_duration: 15,
        },
        {
          id: 'tok-waiting',
          room_id: 'room-xray201',
          status: 'waiting',
          priority: 'P3',
          estimated_duration: 15,
          created_at: new Date(baseTime).toISOString(),
        },
      ];

      // Without break: remainingActive (15) + turnover (5) = 20 min
      const normalWaitMap = calculateRoomWaitTimes(tokens, baseTime, DEFAULT_TURNOVER_MINUTES, 0);
      expect(normalWaitMap.get('tok-waiting')?.waitMinutes).toBe(20);
      expect(normalWaitMap.get('tok-waiting')?.wait).toBe('~20 min');

      // With 15-min Bio Break delay: 20 min + 15 min = 35 min
      const breakWaitMap = calculateRoomWaitTimes(tokens, baseTime, DEFAULT_TURNOVER_MINUTES, BIO_BREAK_DURATION_MINUTES);
      expect(breakWaitMap.get('tok-waiting')?.waitMinutes).toBe(35);
      expect(breakWaitMap.get('tok-waiting')?.wait).toBe('~35 min');
    });

    it('Applies the delay only to the room on break, leaving other rooms unaffected', () => {
      const baseTime = Date.now();
      const allTokens = [
        {
          id: 'tok-xray-active',
          room_id: 'room-xray201',
          status: 'active',
          time_started: new Date(baseTime).toISOString(),
          estimated_duration: 15,
        },
        {
          id: 'tok-xray-wait',
          room_id: 'room-xray201',
          status: 'waiting',
          priority: 'P3',
          estimated_duration: 15,
          created_at: new Date(baseTime).toISOString(),
        },
        {
          id: 'tok-ct-active',
          room_id: 'room-ct301',
          status: 'active',
          time_started: new Date(baseTime).toISOString(),
          estimated_duration: 15,
        },
        {
          id: 'tok-ct-wait',
          room_id: 'room-ct301',
          status: 'waiting',
          priority: 'P3',
          estimated_duration: 15,
          created_at: new Date(baseTime).toISOString(),
        },
      ];

      // Only room-xray201 is on break
      const roomBreakMap = {
        'room-xray201': true,
        'room-ct301': false,
      };

      const queueWaitMap = calculateQueueWaitTimes(allTokens, baseTime, DEFAULT_TURNOVER_MINUTES, roomBreakMap);

      // X-Ray waiting patient has 35 min wait (20 + 15)
      expect(queueWaitMap.get('tok-xray-wait')?.waitMinutes).toBe(35);
      expect(queueWaitMap.get('tok-xray-wait')?.wait).toBe('~35 min');

      // CT Scan waiting patient is unaffected and has 20 min wait
      expect(queueWaitMap.get('tok-ct-wait')?.waitMinutes).toBe(20);
      expect(queueWaitMap.get('tok-ct-wait')?.wait).toBe('~20 min');
    });

    it('Is deterministic and does not compound or double-count delay across multiple invocations', () => {
      const baseTime = Date.now();
      const tokens = [
        {
          id: 'tok-wait-1',
          room_id: 'room-xray201',
          status: 'waiting',
          priority: 'P3',
          estimated_duration: 15,
          created_at: new Date(baseTime).toISOString(),
        },
      ];

      // First run with 15-min break delay
      const res1 = calculateRoomWaitTimes(tokens, baseTime, DEFAULT_TURNOVER_MINUTES, BIO_BREAK_DURATION_MINUTES);
      // Second run (simulating component re-render / timer tick)
      const res2 = calculateRoomWaitTimes(tokens, baseTime, DEFAULT_TURNOVER_MINUTES, BIO_BREAK_DURATION_MINUTES);
      // Third run (simulating page reload)
      const res3 = calculateRoomWaitTimes(tokens, baseTime, DEFAULT_TURNOVER_MINUTES, BIO_BREAK_DURATION_MINUTES);

      // All three runs should return the same result: 15 break + 5 turnover = 20 min total wait
      expect(res1.get('tok-wait-1')?.waitMinutes).toBe(20);
      expect(res2.get('tok-wait-1')?.waitMinutes).toBe(20);
      expect(res3.get('tok-wait-1')?.waitMinutes).toBe(20);
    });
  });
});
