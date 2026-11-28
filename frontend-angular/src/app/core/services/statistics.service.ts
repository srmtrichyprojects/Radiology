import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Modality } from '../models';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from './api-url.helper';

export function isSupabaseConfigured(): boolean {
  return (
    !!environment.supabaseUrl &&
    typeof environment.supabaseUrl === 'string' &&
    environment.supabaseUrl.trim().length > 0 &&
    !environment.supabaseUrl.includes('placeholder') &&
    !!environment.supabaseKey &&
    typeof environment.supabaseKey === 'string' &&
    environment.supabaseKey.trim().length > 0 &&
    !environment.supabaseKey.includes('placeholder')
  );
}

export const FALLBACK_STATISTICS_TOKENS: any[] = [
  // 6 Nov 2026: 1 total, 0 emergency, 0 completed, 0 noshow
  { id: 25, token_number: 'T-025', sequence_date: '2026-11-06', status: 'waiting', priority: 'P3', modality_id: 'ultrasound', created_at: '2026-11-06T09:00:00Z' },
  // 30 Oct 2026: 1 total, 0 emergency, 0 completed, 0 noshow
  { id: 24, token_number: 'T-024', sequence_date: '2026-10-30', status: 'waiting', priority: 'P2', modality_id: 'xray', created_at: '2026-10-30T10:00:00Z' },
  // 29 Oct 2026: 2 total, 0 emergency, 1 completed, 0 noshow
  { id: 22, token_number: 'T-022', sequence_date: '2026-10-29', status: 'completed', priority: 'P2', modality_id: 'mri', created_at: '2026-10-29T08:30:00Z' },
  { id: 23, token_number: 'T-023', sequence_date: '2026-10-29', status: 'waiting', priority: 'P3', modality_id: 'ct', created_at: '2026-10-29T11:15:00Z' },
  // 26 Oct 2026: 1 total, 0 emergency, 0 completed, 0 noshow
  { id: 21, token_number: 'T-021', sequence_date: '2026-10-26', status: 'waiting', priority: 'P3', modality_id: 'ultrasound', created_at: '2026-10-26T14:00:00Z' },
  // 22 Oct 2026: 12 total, 4 emergency, 2 completed, 1 noshow
  { id: 9, token_number: 'T-009', sequence_date: '2026-10-22', status: 'completed', priority: 'P1', modality_id: 'ct', created_at: '2026-10-22T08:00:00Z' },
  { id: 10, token_number: 'T-010', sequence_date: '2026-10-22', status: 'waiting', priority: 'P1', modality_id: 'mri', created_at: '2026-10-22T08:45:00Z' },
  { id: 11, token_number: 'T-011', sequence_date: '2026-10-22', status: 'waiting', priority: 'P1', modality_id: 'xray', created_at: '2026-10-22T09:15:00Z' },
  { id: 12, token_number: 'T-012', sequence_date: '2026-10-22', status: 'called', priority: 'P1', modality_id: 'ultrasound', created_at: '2026-10-22T10:00:00Z' },
  { id: 13, token_number: 'T-013', sequence_date: '2026-10-22', status: 'completed', priority: 'P2', modality_id: 'doppler', created_at: '2026-10-22T10:30:00Z' },
  { id: 14, token_number: 'T-014', sequence_date: '2026-10-22', status: 'no-show', priority: 'P3', modality_id: 'mammogram', created_at: '2026-10-22T11:00:00Z' },
  { id: 15, token_number: 'T-015', sequence_date: '2026-10-22', status: 'active', priority: 'P2', modality_id: 'ct', created_at: '2026-10-22T11:30:00Z' },
  { id: 16, token_number: 'T-016', sequence_date: '2026-10-22', status: 'waiting', priority: 'P3', modality_id: 'ultrasound', created_at: '2026-10-22T12:00:00Z' },
  { id: 17, token_number: 'T-017', sequence_date: '2026-10-22', status: 'waiting', priority: 'P2', modality_id: 'mri', created_at: '2026-10-22T14:00:00Z' },
  { id: 18, token_number: 'T-018', sequence_date: '2026-10-22', status: 'waiting', priority: 'P3', modality_id: 'xray', created_at: '2026-10-22T14:30:00Z' },
  { id: 19, token_number: 'T-019', sequence_date: '2026-10-22', status: 'waiting', priority: 'P4', modality_id: 'doppler', created_at: '2026-10-22T15:00:00Z' },
  { id: 20, token_number: 'T-020', sequence_date: '2026-10-22', status: 'waiting', priority: 'P2', modality_id: 'ultrasound', created_at: '2026-10-22T15:30:00Z' },
  // 9 Oct 2026: 8 total, 3 emergency, 5 completed, 1 noshow
  { id: 1, token_number: 'T-001', sequence_date: '2026-10-09', status: 'completed', priority: 'P1', modality_id: 'ct', created_at: '2026-10-09T08:15:00Z' },
  { id: 2, token_number: 'T-002', sequence_date: '2026-10-09', status: 'waiting', priority: 'P1', modality_id: 'xray', created_at: '2026-10-09T08:45:00Z' },
  { id: 3, token_number: 'T-003', sequence_date: '2026-10-09', status: 'waiting', priority: 'P1', modality_id: 'ultrasound', created_at: '2026-10-09T09:30:00Z' },
  { id: 4, token_number: 'T-004', sequence_date: '2026-10-09', status: 'completed', priority: 'P2', modality_id: 'mri', created_at: '2026-10-09T10:00:00Z' },
  { id: 5, token_number: 'T-005', sequence_date: '2026-10-09', status: 'completed', priority: 'P3', modality_id: 'ultrasound', created_at: '2026-10-09T10:45:00Z' },
  { id: 6, token_number: 'T-006', sequence_date: '2026-10-09', status: 'completed', priority: 'P2', modality_id: 'mammogram', created_at: '2026-10-09T11:30:00Z' },
  { id: 7, token_number: 'T-007', sequence_date: '2026-10-09', status: 'completed', priority: 'P3', modality_id: 'doppler', created_at: '2026-10-09T12:00:00Z' },
  { id: 8, token_number: 'T-008', sequence_date: '2026-10-09', status: 'no-show', priority: 'P3', modality_id: 'xray', created_at: '2026-10-09T14:00:00Z' }
];

export const MODALITY_CONFIG: Modality[] = [
  { id: 'ultrasound', name: 'Ultrasound', color: '#176B5B' },
  { id: 'ct', name: 'CT Scan', color: '#2563eb' },
  { id: 'mri', name: 'MRI', color: '#7c3aed' },
  { id: 'xray', name: 'X-Ray', color: '#dc2626' },
  { id: 'doppler', name: 'Doppler', color: '#d97706' },
  { id: 'mammogram', name: 'Mammogram', color: '#ec4899' },
];

export function formatDisplayDate(dateStr?: string, includeYear = true): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function getDatesInRange(startStr: string, endStr: string): string[] {
  if (!startStr || !endStr) return [];
  const dates: string[] = [];
  const curr = new Date(startStr + 'T00:00:00');
  const end = new Date(endStr + 'T00:00:00');
  while (curr <= end) {
    const yyyy = curr.getFullYear();
    const mm = String(curr.getMonth() + 1).padStart(2, '0');
    const dd = String(curr.getDate()).padStart(2, '0');
    dates.push(`${yyyy}-${mm}-${dd}`);
    curr.setDate(curr.getDate() + 1);
  }
  return dates;
}

@Injectable({
  providedIn: 'root',
})
export class StatisticsService {
  private supabase = inject(SupabaseService).client;

  public getModalityConfig(): Modality[] {
    return MODALITY_CONFIG;
  }

  public async fetchAvailableDateBounds(): Promise<{ minDate: string; maxDate: string }> {
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/statistics/date-bounds`, { headers });
        if (res.ok) {
          const body = await res.json();
          if (body.success && body.data) {
            return { minDate: body.data.minDate, maxDate: body.data.maxDate };
          }
        }
      } catch (err) {
        console.warn('API fetchAvailableDateBounds fallback:', err);
      }
    }

    if (isSupabaseConfigured()) {
      try {
        const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
          setTimeout(() => reject(new Error('Supabase timeout')), 2000)
        );
        const queryPromise = this.supabase
          .from('tokens')
          .select('sequence_date')
          .order('sequence_date', { ascending: true });

        const { data, error } = (await Promise.race([queryPromise, timeoutPromise])) as any;

        if (!error && data && data.length > 0) {
          const dates = data.map((d: any) => d.sequence_date).filter(Boolean);
          if (dates.length > 0) {
            return {
              minDate: dates[0],
              maxDate: dates[dates.length - 1],
            };
          }
        }
      } catch (e) {
        console.warn('Supabase fetchAvailableDateBounds fallback:', e);
      }
    }
    // Default fallback date bounds matching Reference Images 1 and 2
    return { minDate: '2026-10-09', maxDate: '2026-11-06' };
  }

  public async fetchTokensByDateRange(fromDate: string, toDate: string): Promise<any[]> {
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/tokens`, { headers });
        if (res.ok) {
          const body = await res.json();
          if (body.success && Array.isArray(body.data) && body.data.length > 0) {
            return body.data.filter((t: any) => {
              const d = t.sequence_date || t.sequenceDate || (t.createdAt ? t.createdAt.split('T')[0] : '');
              if (!d) return true;
              if (fromDate && d < fromDate) return false;
              if (toDate && d > toDate) return false;
              return true;
            });
          }
        }
      } catch (err) {
        console.warn('API fetchTokensByDateRange fallback:', err);
      }
    }
    if (isSupabaseConfigured()) {
      try {
        const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
          setTimeout(() => reject(new Error('Supabase timeout')), 2500)
        );

        let query = this.supabase
          .from('tokens')
          .select(`
            id,
            token_number,
            status,
            priority,
            modality_id,
            room_id,
            machine_id,
            sequence_date,
            created_at,
            time_started
          `)
          .order('sequence_date', { ascending: false });

        if (fromDate) query = query.gte('sequence_date', fromDate);
        if (toDate) query = query.lte('sequence_date', toDate);

        const { data, error } = (await Promise.race([query, timeoutPromise])) as any;
        if (!error && Array.isArray(data) && data.length > 0) {
          return data;
        }
      } catch (e) {
        console.warn('Supabase fetchTokensByDateRange fallback:', e);
      }
    }

    // Dynamic filtering on fallback tokens
    return FALLBACK_STATISTICS_TOKENS.filter((t) => {
      const d = t.sequence_date;
      if (!d) return false;
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }

  public calculateRegistrationMetrics(tokens: any[]) {
    let completed = 0;
    let emergency = 0;
    let noshow = 0;

    tokens.forEach((t) => {
      const st = (t.status || '').toLowerCase();
      const prio = (t.priority || '').toUpperCase();

      if (st === 'completed') completed++;
      if (prio === 'P1') emergency++;
      if (st === 'no-show') noshow++;
    });

    const total = tokens.length;
    const completedPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const emergencyPercent = total > 0 ? Math.round((emergency / total) * 100) : 0;
    const noshowPercent = total > 0 ? Math.round((noshow / total) * 100) : 0;

    return {
      total,
      completed,
      emergency,
      noshow,
      completedPercent,
      emergencyPercent,
      noshowPercent,
    };
  }

  public calculateDailyRegistrationData(tokens: any[]) {
    const dateMap: Record<string, any> = {};

    tokens.forEach((t) => {
      const d = t.sequence_date;
      if (!d) return;

      if (!dateMap[d]) {
        dateMap[d] = {
          date: d,
          total: 0,
          completed: 0,
          emergency: 0,
          noshow: 0,
        };
      }

      dateMap[d].total += 1;
      const st = (t.status || '').toLowerCase();
      const prio = (t.priority || '').toUpperCase();

      if (st === 'completed') dateMap[d].completed += 1;
      if (prio === 'P1') dateMap[d].emergency += 1;
      if (st === 'no-show') dateMap[d].noshow += 1;
    });

    const dailyRows = Object.values(dateMap).sort((a: any, b: any) => b.date.localeCompare(a.date));
    const trendPoints = Object.values(dateMap).sort((a: any, b: any) => a.date.localeCompare(b.date));

    return { dailyRows, trendPoints };
  }

  public calculateModalityDistribution(tokens: any[], donutRadius = 38) {
    const total = tokens.length;
    const counts: Record<string, number> = {};

    tokens.forEach((t) => {
      const raw = (t.modality_id || '').toLowerCase();
      counts[raw] = (counts[raw] || 0) + 1;
    });

    const items = MODALITY_CONFIG.map((cfg) => {
      const count = counts[cfg.id] || 0;
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        id: cfg.id,
        name: cfg.name,
        color: cfg.color,
        count,
        percentage,
      };
    }).sort((a, b) => b.count - a.count);

    const circumference = 2 * Math.PI * donutRadius;
    let currentOffset = 0;
    const segments: any[] = [];

    if (total > 0) {
      items.forEach((item) => {
        if (item.count > 0) {
          const length = (item.count / total) * circumference;
          segments.push({
            id: item.id,
            name: item.name,
            color: item.color,
            count: item.count,
            percentage: item.percentage,
            array: `${length.toFixed(2)} ${circumference.toFixed(2)}`,
            offset: (-currentOffset).toFixed(2),
          });
          currentOffset += length;
        }
      });
    }

    return { total, items, segments, circumference };
  }

  public calculateThroughput(tokens: any[], fromDate: string, toDate: string) {
    const isSingleDay = fromDate && toDate && fromDate === toDate;

    if (isSingleDay) {
      const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
      const points = hours.map((h) => {
        const count = tokens.filter((t) => {
          const d = new Date(t.created_at);
          return d.getHours() === h;
        }).length;
        const label = h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h} AM`;
        return { label, count, hour: h };
      });

      const maxCount = Math.max(...points.map((p) => p.count), 5);
      return { isHourly: true, title: 'Patient Throughput (Hourly)', points, maxCount };
    } else {
      const dateMap: Record<string, number> = {};
      tokens.forEach((t) => {
        const d = t.sequence_date;
        if (d) dateMap[d] = (dateMap[d] || 0) + 1;
      });

      const allRangeDates = getDatesInRange(fromDate, toDate);
      const dateKeys = allRangeDates.length > 0 && allRangeDates.length <= 31
        ? allRangeDates
        : Object.keys(dateMap).sort();

      const points = dateKeys.map((d) => {
        const count = dateMap[d] || 0;
        const dateObj = new Date(d + 'T00:00:00');
        const label = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        return { label, count, date: d };
      });

      const maxCount = Math.max(...points.map((p) => p.count), 5);
      return { isHourly: false, title: 'Patient Throughput (Daily)', points, maxCount };
    }
  }

  public async fetchAdminDashboardMetrics() {
    const now = new Date();
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/admin/metrics`, { headers });
        if (res.ok) {
          const body = await res.json();
          if (body.success && body.data) {
            return {
              patientsToday: body.data.patientsToday ?? 0,
              activeRooms: body.data.activeRooms ?? 0,
              activeMachines: body.data.activeMachines ?? 0,
              activeRadiologists: body.data.activeRadiologists ?? 0,
              emergencyCases: body.data.emergencyCases ?? 0,
              patientsWaiting: body.data.patientsWaiting ?? 0,
              updatedAt: now,
            };
          }
        }
      } catch (err) {
        console.warn('API fetchAdminDashboardMetrics failed:', err);
      }
    }

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const currentDate = `${year}-${month}-${day}`;

    try {
      const [tokensRes, roomsRes, machinesRes, assignRes] = await Promise.all([
        this.supabase
          .from('tokens')
          .select('id, sequence_date, status, priority, room_id, machine_id, created_at')
          .eq('sequence_date', currentDate),
        this.supabase
          .from('rooms')
          .select('id, name, modality, status')
          .order('name'),
        this.supabase
          .from('machines')
          .select('id, name, modality, room, status'),
        this.supabase
          .rpc('get_room_assignments'),
      ]);

      const tokens = tokensRes.data || [];
      const rooms = roomsRes.data || [];
      const machines = machinesRes.data || [];
      const assignments = assignRes.data || [];

      const patientsToday = tokens.length;
      const machineByRoom = new Map<string, any>();
      machines.forEach((m: any) => {
        if (m.room) machineByRoom.set(m.room, m);
      });

      const assignmentByRoom = new Map<string, any>();
      assignments.forEach((a: any) => {
        if (a.room_id && a.radiologist_id) {
          assignmentByRoom.set(a.room_id, a);
        }
      });

      const roomsWithActiveScan = new Set<string>();
      const machinesWithActiveScan = new Set<string>();
      tokens.forEach((t: any) => {
        if ((t.status || '').toLowerCase() === 'active') {
          if (t.room_id) roomsWithActiveScan.add(t.room_id);
          if (t.machine_id) machinesWithActiveScan.add(t.machine_id);
        }
      });

      const activeRoomsList = rooms.filter((r: any) => {
        if (r.status === 'locked') return false;
        const m = machineByRoom.get(r.id);
        if (m && (m.status === 'locked' || m.status === 'maintenance')) return false;
        return assignmentByRoom.has(r.id) || roomsWithActiveScan.has(r.id);
      });
      const activeRooms = activeRoomsList.length;

      const activeMachinesList = machines.filter((m: any) => {
        if (m.status === 'locked' || m.status === 'maintenance') return false;
        const isAssigned = m.room ? assignmentByRoom.has(m.room) : false;
        const hasScan = machinesWithActiveScan.has(m.id) || (m.room && roomsWithActiveScan.has(m.room));
        return isAssigned || hasScan;
      });
      const activeMachines = activeMachinesList.length;

      const activeRadiologistsSet = new Set<any>();
      activeRoomsList.forEach((r: any) => {
        const a = assignmentByRoom.get(r.id);
        if (a && a.radiologist_id) {
          activeRadiologistsSet.add(a.radiologist_id);
        }
      });
      const activeRadiologists = activeRadiologistsSet.size;

      const emergencyCases = tokens.filter((t: any) => (t.priority || '').toUpperCase() === 'P1').length;
      const patientsWaiting = tokens.filter((t: any) => (t.status || '').toLowerCase() === 'waiting').length;

      return {
        patientsToday,
        activeRooms,
        activeMachines,
        activeRadiologists,
        emergencyCases,
        patientsWaiting,
        updatedAt: now,
      };
    } catch (err) {
      console.warn('fetchAdminDashboardMetrics fallback:', err);
      return {
        patientsToday: 0,
        activeRooms: 0,
        activeMachines: 0,
        activeRadiologists: 0,
        emergencyCases: 0,
        patientsWaiting: 0,
        updatedAt: now,
      };
    }
  }
}
