import { Injectable } from '@angular/core';
import { resolveApiUrl } from '../../../core/services/api-url.helper';

export interface Metrics {
  patientsToday: number;
  activeRooms: number;
  activeMachines: number;
  activeRadiologists: number;
  emergencyCases: number;
  patientsWaiting: number;
}

export interface User {
  id: number | string;
  employee_id?: string;
  name: string;
  email: string;
  role: string;
  department: string;
  phone?: string;
  phone_number?: string;
  average_scans_per_day?: number | null;
  scanCount?: number | null;
}

export interface Machine {
  id: string;
  name: string;
  room: string;
  modality: string;
  status: string;
  lockReason?: string;
}

export interface Room {
  id: string;
  name: string;
  radiologist: string;
  modality: string;
  status: string;
  approvalStatus?: string;
  blockReason?: string;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private getHeaders(): Record<string, string> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  async fetchMetrics(): Promise<Metrics> {
    const apiUrl = resolveApiUrl();
    try {
      const res = await fetch(`${apiUrl}/admin/metrics`, { headers: this.getHeaders() });
      if (res.ok) {
        const body = await res.json();
        if (body.success && body.data) {
          return body.data;
        }
      } else {
        console.error(`Failed to fetch metrics: HTTP ${res.status}`);
      }
    } catch (e) {
      console.error('API metrics fetch failed:', e);
    }

    return {
      patientsToday: 0,
      activeRooms: 0,
      activeMachines: 0,
      activeRadiologists: 0,
      emergencyCases: 0,
      patientsWaiting: 0,
    };
  }

  async getUsers(): Promise<User[]> {
    const apiUrl = resolveApiUrl();
    try {
      const res = await fetch(`${apiUrl}/users`, { headers: this.getHeaders() });
      if (res.ok) {
        const body = await res.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          return body.data.map((u: any) => ({
            id: u.id,
            employee_id: u.employee_id || u.employeeId || `EMP-${String(u.id).padStart(3, '0')}`,
            name: u.name,
            email: u.email,
            role: u.role,
            department: u.department,
            phone_number: u.phone || u.phone_number || '-',
            average_scans_per_day: u.averageScansPerDay ?? u.average_scans_per_day ?? null,
            scanCount: u.scanCount ?? u.averageScansPerDay ?? null,
          }));
        }
      }
    } catch (e) {
      console.warn('API users fetch failed, fallback to mock:', e);
    }

    return new Promise((resolve) =>
      setTimeout(
        () =>
          resolve([
            { id: 'ADMIN', employee_id: 'EMP-ADMIN', name: 'Admin User', email: 'clgworkspace22@gmail.com', role: 'Admin', department: 'Administration', phone_number: '-', average_scans_per_day: null },
            { id: 'REC', employee_id: 'EMP-REC', name: 'Kavita', email: 'kavita@srm.com', role: 'Receptionist', department: 'Front Desk', phone_number: '-', average_scans_per_day: null },
            { id: 'HOD', employee_id: 'EMP-HOD', name: 'HOD', email: 'hod@srmmc.com', role: 'HOD', department: 'Radiology', phone_number: '-', average_scans_per_day: 0 },
            { id: 'RAD', employee_id: 'EMP-RAD', name: 'Pradeep', email: 'pradeep@srmmc.com', role: 'Radiologist', department: 'Radiology', phone_number: '-', average_scans_per_day: 7 },
            { id: 'R02', employee_id: 'EMP-R02', name: 'Dr. Ramesh Kumar', email: 'ramesh@srmmc.com', role: 'Radiologist', department: 'Radiology', phone_number: '-', average_scans_per_day: 0 },
            { id: 'R03', employee_id: 'EMP-R03', name: 'Dr. Anjali Nair', email: 'anjali@srmmc.com', role: 'Radiologist', department: 'Radiology', phone_number: '-', average_scans_per_day: 1 },
            { id: 'R04', employee_id: 'EMP-R04', name: 'Dr. Venkatesh Prabhu', email: 'venkatesh@srmmc.com', role: 'Radiologist', department: 'Radiology', phone_number: '-', average_scans_per_day: 0 },
            { id: 'R05', employee_id: 'EMP-R05', name: 'Dr. Lakshmi Iyer', email: 'lakshmi@srmmc.com', role: 'Radiologist', department: 'Radiology', phone_number: '-', average_scans_per_day: 0 },
            { id: 'N01', employee_id: 'EMP-N01', name: 'Karthik', email: 'karthik@srmmc.com', role: 'Nurse', department: 'Radiology', phone_number: '-', average_scans_per_day: null },
            { id: 'N02', employee_id: 'EMP-N02', name: 'Meena', email: 'meena@srmmc.com', role: 'Nurse', department: 'Radiology', phone_number: '-', average_scans_per_day: null },
            { id: 'N03', employee_id: 'EMP-N03', name: 'Suresh', email: 'suresh@srmmc.com', role: 'Nurse', department: 'Radiology', phone_number: '-', average_scans_per_day: null },
          ]),
        300
      )
    );
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User> {
    const apiUrl = resolveApiUrl();
    const payload: any = {};
    
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.email !== undefined) payload.email = updates.email;
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.department !== undefined) payload.department = updates.department;
    if (updates.phone_number !== undefined) payload.phone = updates.phone_number;
    if (updates.average_scans_per_day !== undefined) payload.averageScansPerDay = updates.average_scans_per_day;

    const res = await fetch(`${apiUrl}/users/${id}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const errorMsg = body?.message || body?.error || `Failed to update user: HTTP ${res.status}`;
      throw new Error(errorMsg);
    }

    const body = await res.json();
    if (!body.success) {
      throw new Error(body.message || 'Update failed');
    }

    return {
      id: body.data.id,
      employee_id: body.data.employee_id || body.data.employeeId,
      name: body.data.name,
      email: body.data.email,
      role: body.data.role,
      department: body.data.department,
      phone_number: body.data.phone || body.data.phone_number || '-',
      average_scans_per_day: body.data.averageScansPerDay ?? body.data.average_scans_per_day ?? null
    };
  }

  async deleteUser(id: number): Promise<boolean> {
    const apiUrl = resolveApiUrl();
    
    const res = await fetch(`${apiUrl}/users/${id}`, {
      method: 'DELETE',
      headers: this.getHeaders()
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const errorMsg = body?.message || body?.error || `Failed to delete user: HTTP ${res.status}`;
      throw new Error(errorMsg);
    }

    const body = await res.json();
    if (!body.success) {
      throw new Error(body.message || 'Delete failed');
    }

    return true;
  }

  async getMachines(): Promise<Machine[]> {
    const apiUrl = resolveApiUrl();
    try {
      const res = await fetch(`${apiUrl}/machines`, { headers: this.getHeaders() });
      if (res.ok) {
        const body = await res.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          return body.data.map((m: any) => ({
            id: m.id,
            name: m.name,
            room: m.room,
            modality: m.modality,
            status: m.status,
            lockReason: m.lockReason,
          }));
        }
      }
    } catch (e) {
      console.warn('API machines fetch failed, fallback to mock:', e);
    }

    return new Promise((resolve) =>
      setTimeout(
        () =>
          resolve([
            { id: 'MRI-01', name: 'MRI Scanner 1', room: 'Room 101', modality: 'MRI', status: 'active' },
            { id: 'CT-01', name: 'CT Scanner 1', room: 'Room 102', modality: 'CT', status: 'active' },
            { id: 'XR-01', name: 'X-Ray Machine 1', room: 'Room 103', modality: 'X-Ray', status: 'locked', lockReason: 'Scheduled maintenance' },
            { id: 'US-01', name: 'Ultrasound 1', room: 'Room 104', modality: 'Ultrasound', status: 'active' },
          ]),
        400
      )
    );
  }

  async getRooms(): Promise<Room[]> {
    const apiUrl = resolveApiUrl();
    try {
      const res = await fetch(`${apiUrl}/rooms`, { headers: this.getHeaders() });
      if (res.ok) {
        const body = await res.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          return body.data.map((r: any) => ({
            id: r.id,
            name: r.name,
            radiologist: r.radiologist || '',
            modality: r.modality,
            status: r.status,
            approvalStatus: r.approvalStatus,
            blockReason: r.blockReason,
          }));
        }
      }
    } catch (e) {
      console.warn('API rooms fetch failed, fallback to mock:', e);
    }

    return new Promise((resolve) =>
      setTimeout(
        () =>
          resolve([
            { id: 'R-101', name: 'Room 101', radiologist: 'Dr. Anitha Kumar', modality: 'MRI', status: 'active' },
            { id: 'R-102', name: 'Room 102', radiologist: 'Dr. Suresh Babu', modality: 'CT', status: 'active' },
            { id: 'R-103', name: 'Room 103', radiologist: '', modality: 'X-Ray', status: 'idle' },
            { id: 'R-104', name: 'Room 104', radiologist: '', modality: 'Ultrasound', status: 'active' },
          ]),
        400
      )
    );
  }
}
