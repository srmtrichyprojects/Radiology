import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { User } from '../models';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from './api-url.helper';
import initialUsers from '../../../assets/data/users.json';

function isSupabaseConfigured(): boolean {
  const url = environment.supabaseUrl || '';
  const key = environment.supabaseKey || '';
  return !url.includes('placeholder') && !key.includes('placeholder') && url.startsWith('http');
}

function withTimeout<T>(promise: any, timeoutMs: number = 1500, fallbackValue: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs)),
  ]).catch(() => fallbackValue);
}

export const PERMANENT_NURSES: User[] = [
  { id: 11, employee_id: 'EMP-011', name: 'Anita Devi', email: 'anita.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543211', phone_number: '9876543211', status: 'active', is_active: true, active: true },
  { id: 12, employee_id: 'EMP-012', name: 'Deepa Krishnan', email: 'deepa.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543212', phone_number: '9876543212', status: 'active', is_active: true, active: true },
  { id: 13, employee_id: 'EMP-013', name: 'Revathi S', email: 'revathi.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543213', phone_number: '9876543213', status: 'active', is_active: true, active: true },
  { id: 14, employee_id: 'EMP-014', name: 'Keerthana R', email: 'keerthana.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543214', phone_number: '9876543214', status: 'active', is_active: true, active: true },
  { id: 15, employee_id: 'EMP-015', name: 'Divya M', email: 'divya.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543215', phone_number: '9876543215', status: 'active', is_active: true, active: true },
  { id: 16, employee_id: 'EMP-016', name: 'Pavithra K', email: 'pavithra.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543216', phone_number: '9876543216', status: 'active', is_active: true, active: true },
  { id: 17, employee_id: 'EMP-017', name: 'Sangeetha P', email: 'sangeetha.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543217', phone_number: '9876543217', status: 'active', is_active: true, active: true },
  { id: 18, employee_id: 'EMP-018', name: 'Harini V', email: 'harini.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543218', phone_number: '9876543218', status: 'active', is_active: true, active: true },
  { id: 19, employee_id: 'EMP-019', name: 'Janani S', email: 'janani.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543219', phone_number: '9876543219', status: 'active', is_active: true, active: true },
  { id: 20, employee_id: 'EMP-020', name: 'Meena R', email: 'meena.nurse@srmmc.com', role: 'Nurse', department: 'Radiology', phone: '9876543220', phone_number: '9876543220', status: 'active', is_active: true, active: true },
];

const DEFAULT_ADMIN: User = {
  id: 38,
  employee_id: 'EMP-038',
  name: 'System Admin',
  role: 'Admin',
  email: 'clgworkspace22@gmail.com',
  status: 'active',
  is_active: true,
  active: true,
};

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private supabase = inject(SupabaseService).client;
  private _fallbackUsers: User[] = this.initFallbackUsers();

  private initFallbackUsers(): User[] {
    const combined = [...(initialUsers as unknown as User[]), ...PERMANENT_NURSES].filter((u) => u.role !== 'Assistant');
    const map = new Map<number | string, User>();
    combined.forEach((u) => {
      if (!map.has(u.id)) {
        const isDocRole = u.role === 'Radiologist' || u.role === 'HOD';
        const scanVal = isDocRole
          ? (u.average_scans_per_day !== undefined && u.average_scans_per_day !== null
              ? Number(u.average_scans_per_day)
              : (u.scanCount !== undefined && u.scanCount !== null ? Number(u.scanCount) : null))
          : null;
        map.set(u.id, {
          ...u,
          phone_number: u.phone || u.phone_number || '',
          average_scans_per_day: scanVal,
          scanCount: scanVal,
          is_active: u.status !== 'inactive' && u.active !== false && u.is_active !== false,
          status: (u.status === 'inactive' || u.active === false || u.is_active === false) ? 'inactive' : 'active',
          active: u.status !== 'inactive' && u.active !== false && u.is_active !== false,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => Number(a.id) - Number(b.id));
  }

  public isAverageScansApplicable(role: string): boolean {
    return role === 'Radiologist' || role === 'HOD';
  }

  public canAccessUsersModule(role: string): boolean {
    return role === 'Admin' || role === 'Administrator' || role === 'HOD';
  }

  public canCreateUsers(role: string): boolean {
    return role === 'Admin' || role === 'Administrator';
  }

  public async getStaffUsers(requestingUser?: User | null): Promise<User[]> {
    const reqUser = requestingUser || DEFAULT_ADMIN;

    // 1. Fetch from ASP.NET Core API
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/users`, { headers });
        if (res.ok) {
          const body = await res.json();
          if (body.success && Array.isArray(body.data) && body.data.length > 0) {
            let users: User[] = body.data.map((u: any) => ({
              id: u.id,
              employee_id: u.employee_id || u.employeeId || `EMP-${String(u.id).padStart(3, '0')}`,
              name: u.name,
              email: u.email,
              role: u.role,
              department: u.department,
              phone: u.phone || u.phone_number || '',
              phone_number: u.phone || u.phone_number || '',
              status: u.status || (u.isActive || u.is_active ? 'active' : 'inactive'),
              is_active: u.isActive ?? u.is_active ?? true,
              active: u.active ?? u.isActive ?? true,
              average_scans_per_day: u.averageScansPerDay ?? u.average_scans_per_day ?? null,
              scanCount: u.scanCount ?? u.averageScansPerDay ?? null,
              assignedRoom: u.assignedRoom || null,
            }));

            if (reqUser.role === 'HOD') {
              users = users.filter((u) => u.role !== 'Admin' && u.role !== 'Administrator');
            }
            this._fallbackUsers = [...users];
            return users;
          }
        }
      } catch (err) {
        console.warn('API users fetch failed, falling back to local/supabase:', err);
      }
    }

    if (isSupabaseConfigured()) {
      try {
        const queryPromise = this.supabase
          .from('users')
          .select('*')
          .order('id', { ascending: true })
          .then((r: any) => (!r.error && Array.isArray(r.data) && r.data.length > 0 ? r.data : null));

        const data = await withTimeout<any[] | null>(queryPromise, 1500, null);
        if (data && data.length > 0) {
          let users = data.map((u: any) => ({
            ...u,
            phone: u.phone || u.phone_number || '',
            phone_number: u.phone_number || u.phone || '',
            is_active: u.active ?? u.is_active ?? true,
            status: (u.active === false || u.is_active === false) ? 'inactive' : 'active',
          }));
          if (reqUser.role === 'HOD') {
            users = users.filter((u: any) => u.role !== 'Admin' && u.role !== 'Administrator');
          }
          return users;
        }
      } catch (e) {
        console.warn('Supabase users query fallback to local:', e);
      }
    }

    const activeFallback = this._fallbackUsers.filter((u) => u.is_active !== false && u.status !== 'inactive');
    if (reqUser.role === 'HOD') {
      return activeFallback.filter((u) => u.role !== 'Admin' && u.role !== 'Administrator');
    }
    return [...activeFallback];
  }

  public async createUser(userData: Partial<User>, requestingUser?: User | null): Promise<User> {
    const reqUser = requestingUser || DEFAULT_ADMIN;

    const nextId = Math.max(...this._fallbackUsers.map((u) => Number(u.id) || 0), 0) + 1;
    const empId = userData.employee_id || `EMP-${String(nextId).padStart(3, '0')}`;
    const newUser: User = {
      id: nextId,
      employee_id: empId,
      name: userData.name || '',
      email: userData.email || '',
      role: userData.role || 'Radiologist',
      department: userData.department || 'Radiology',
      phone: userData.phone || userData.phone_number || '',
      phone_number: userData.phone || userData.phone_number || '',
      status: 'active',
      is_active: true,
      active: true,
      average_scans_per_day: this.isAverageScansApplicable(userData.role || '') ? Number(userData.average_scans_per_day) || 20 : null,
      scanCount: this.isAverageScansApplicable(userData.role || '') ? Number(userData.average_scans_per_day) || 20 : null,
      assignedRoom: userData.assignedRoom || null,
    };

    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/users`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: userData.name,
            email: userData.email,
            role: userData.role,
            department: userData.department,
            phone: userData.phone || userData.phone_number,
            assignedRoom: userData.assignedRoom,
            averageScansPerDay: userData.average_scans_per_day,
          }),
        });

        if (res.ok) {
          const body = await res.json();
          if (body.success && body.data) {
            const u = body.data;
            const created: User = {
              id: u.id,
              employee_id: u.employee_id || u.employeeId || empId,
              name: u.name,
              email: u.email,
              role: u.role,
              department: u.department,
              phone: u.phone || u.phone_number || '',
              phone_number: u.phone || u.phone_number || '',
              status: 'active',
              is_active: true,
              active: true,
              average_scans_per_day: u.averageScansPerDay ?? null,
              scanCount: u.scanCount ?? null,
              assignedRoom: u.assignedRoom || null,
            };
            this._fallbackUsers.push(created);
            return created;
          }
        }
      } catch (err) {
        console.warn('API createUser failed, falling back:', err);
      }
    }

    if (isSupabaseConfigured()) {
      try {
        await withTimeout(this.supabase.from('users').insert([newUser]), 1500, null);
      } catch (e) {
        console.warn('Supabase insert failed, added locally:', e);
      }
    }

    this._fallbackUsers.push(newUser);
    return newUser;
  }

  public async createStaffUser(userData: Partial<User>, requestingUser?: User | null): Promise<User> {
    return this.createUser(userData, requestingUser);
  }

  public async updateUser(userId: number | string, updates: Partial<User>, requestingUser?: User | null): Promise<User> {
    const reqUser = requestingUser || DEFAULT_ADMIN;
    const index = this._fallbackUsers.findIndex(
      (u) => String(u.id) === String(userId) || String(u.employee_id) === String(userId)
    );
    if (index === -1) {
      throw new Error(`User with ID ${userId} not found.`);
    }

    const targetUser = this._fallbackUsers[index];
    if (reqUser.role === 'HOD' && (targetUser.role === 'Admin' || targetUser.role === 'Administrator')) {
      throw new Error('Unauthorized: HOD cannot edit Administrator accounts.');
    }

    const updatedUser: User = {
      ...targetUser,
      ...updates,
      phone: updates.phone !== undefined ? updates.phone : (updates.phone_number !== undefined ? updates.phone_number : targetUser.phone),
      phone_number: updates.phone_number !== undefined ? updates.phone_number : (updates.phone !== undefined ? updates.phone : targetUser.phone_number),
      average_scans_per_day: updates.average_scans_per_day !== undefined ? updates.average_scans_per_day : (updates.scanCount !== undefined ? updates.scanCount : targetUser.average_scans_per_day),
      scanCount: updates.scanCount !== undefined ? updates.scanCount : (updates.average_scans_per_day !== undefined ? updates.average_scans_per_day : targetUser.scanCount),
    };

    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        await fetch(`${apiUrl}/users/${targetUser.id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            name: updates.name,
            email: updates.email,
            role: updates.role,
            department: updates.department,
            phone: updates.phone || updates.phone_number,
            isActive: updates.is_active ?? updates.active,
            assignedRoom: updates.assignedRoom,
            averageScansPerDay: updates.average_scans_per_day ?? updates.scanCount,
          }),
        });
      } catch (err) {
        console.warn('API updateUser failed:', err);
      }
    }

    if (isSupabaseConfigured()) {
      try {
        await withTimeout(this.supabase.from('users').update(updates).eq('id', targetUser.id), 1500, null);
      } catch (e) {
        console.warn('Supabase update failed, updated locally:', e);
      }
    }

    this._fallbackUsers[index] = updatedUser;
    return updatedUser;
  }

  public async updateStaffUser(userId: number | string, updates: Partial<User>, requestingUser?: User | null): Promise<User> {
    return this.updateUser(userId, updates, requestingUser);
  }

  public async toggleUserStatus(userId: number | string, statusOrUser?: boolean | User | null, requestingUser?: User | null): Promise<User> {
    const user = this._fallbackUsers.find(
      (u) => String(u.id) === String(userId) || String(u.employee_id) === String(userId)
    );
    if (!user) {
      throw new Error(`User with ID ${userId} not found.`);
    }

    let newActive: boolean;
    let reqUser: User | null = null;

    if (typeof statusOrUser === 'boolean') {
      newActive = statusOrUser;
      reqUser = requestingUser || DEFAULT_ADMIN;
    } else {
      newActive = !user.is_active;
      reqUser = (statusOrUser as User) || requestingUser || DEFAULT_ADMIN;
    }

    return this.updateUser(
      user.id,
      { is_active: newActive, active: newActive, status: newActive ? 'active' : 'inactive' },
      reqUser
    );
  }

  public async deactivateStaffUser(userId: number | string, requestingUser?: User | null): Promise<User> {
    const user = this._fallbackUsers.find(
      (u) => String(u.id) === String(userId) || String(u.employee_id) === String(userId)
    );
    if (!user) {
      throw new Error(`User with ID ${userId} not found.`);
    }

    if (requestingUser) {
      if (String(requestingUser.id) === String(user.id) || String(requestingUser.employee_id) === String(user.employee_id)) {
        throw new Error('You cannot delete your own account.');
      }
      if (requestingUser.role === 'HOD' && (user.role === 'Admin' || user.role === 'Administrator')) {
        throw new Error('Unauthorized: HOD cannot delete Administrator accounts.');
      }
    }

    return this.updateUser(
      user.id,
      { is_active: false, active: false, status: 'inactive' },
      requestingUser
    );
  }
}
