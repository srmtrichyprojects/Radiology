import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { resolveApiUrl } from './api-url.helper';

export interface WorkLogDto {
  id: number;
  date: string;
  doctorId: string;
  doctorName: string;
  loginTime: string;
  logoutTime: string;
  workingMinutes: number;
  patientsHandled: number;
}

export interface AuditLogDto {
  date: string;
  time: string;
  action: string;
  doctorName: string;
  doctorId: string;
  room: string;
  caseToken: string;
  targetSpecialist: string;
  notes: string;
}

@Injectable({
  providedIn: 'root',
})
export class WorkLogService {
  private http = inject(HttpClient);

  private getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  public async getStaffDutyLogs(doctorId?: string): Promise<WorkLogDto[]> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      console.error('API URL not configured');
      return [];
    }

    try {
      const params: any = {};
      if (doctorId && doctorId !== 'all') {
        params.doctorId = doctorId;
      }

      const response = await this.http.get<any>(
        `${apiUrl}/worklogs`,
        {
          headers: this.getAuthHeaders(),
          params
        }
      ).toPromise();

      if (response && response.success && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('Error fetching work logs:', error);
      return [];
    }
  }

  public async getAuditLogs(doctorId?: string, category?: string, search?: string): Promise<AuditLogDto[]> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      console.error('API URL not configured');
      return [];
    }

    try {
      const params: any = {};
      if (doctorId && doctorId !== 'all') {
        params.doctorId = doctorId;
      }
      if (category && category !== 'all') {
        params.category = category;
      }
      if (search) {
        params.search = search;
      }

      const response = await this.http.get<any>(
        `${apiUrl}/worklogs/audit`,
        {
          headers: this.getAuthHeaders(),
          params
        }
      ).toPromise();

      if (response && response.success && Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      return [];
    }
  }
}
