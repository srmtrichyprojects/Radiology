import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { SupabaseService } from './supabase.service';
import { DiscussionRequest } from '../models';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from './api-url.helper';

const STORAGE_KEY_REQUESTS = 'rms_expert_discussion_requests';
const STORAGE_KEY_AUDIT = 'rms_consultation_audit_logs';

const DEFAULT_REQUESTS: DiscussionRequest[] = [
  {
    id: 'req-001',
    type: 'expert_discussion',
    fromDoctorId: 'DOC001',
    fromDoctorName: 'Dr. Rajesh Kumar',
    fromRoomId: 'room-usg101',
    fromRoomName: 'USG101',
    toDoctorId: 'DOC002',
    toDoctorName: 'Dr. Priya Sharma',
    patientId: 6,
    tokenNumber: 'T-003',
    patientName: 'Kavita Nair',
    protocol: 'NT Scan',
    notes: 'Please review complex fetal nuchal translucency measurement and ductus venosus flow.',
    status: 'pending',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    timestampStr: '10:15 AM',
    reassignmentDetails: null,
  },
  {
    id: 'req-002',
    type: 'expert_discussion',
    fromDoctorId: 'DOC003',
    fromDoctorName: 'Dr. Arun Patel',
    fromRoomId: 'room-ct301',
    fromRoomName: 'CT301',
    toDoctorId: 'DOC001',
    toDoctorName: 'Dr. Rajesh Kumar',
    patientId: 4,
    tokenNumber: 'T-030',
    patientName: 'SANJAY RAO',
    protocol: 'CT Brain',
    notes: 'Urgent second opinion on suspected subarachnoid hemorrhage vs artifact.',
    status: 'pending',
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    timestampStr: '09:45 AM',
    reassignmentDetails: null,
  },
];

export interface AvailableStaffDto {
  userId: number;
  employeeId: string;
  fullName: string;
  role: string;
  isAvailable: boolean;
  unavailableReason?: string;
}

export interface SendDiscussionRequestDto {
  fromDoctorId: string;
  fromDoctorName: string;
  fromRoomId: string;
  fromRoomName: string;
  toDoctorId: string;
  toDoctorName: string;
  patientId: number;
  tokenNumber: string;
  patientName: string;
  protocol: string;
  notes?: string;
  requestedDurationMinutes: number;
  dutyCoverPersonId: number;
  dutyCoverCategory: string;
}

export interface ActiveDiscussionDto {
  requestId: string;
  patientName: string;
  tokenNumber: string;
  role: string;
  startedAt: string;
  expectedEndAt: string;
  requestedDurationMinutes: number;
  elapsedMinutes: number;
  minutesRemaining: number;
}

export interface ActiveDiscussionResponseDto {
  hasActiveDiscussion: boolean;
  activeDiscussion?: ActiveDiscussionDto;
}

@Injectable({
  providedIn: 'root',
})
export class ConsultationService {
  private http = inject(HttpClient);
  private supabase = inject(SupabaseService).client;
  private requests: DiscussionRequest[] = this.loadRequests();
  private discussionsSubject = new BehaviorSubject<DiscussionRequest[]>(this.requests);
  public discussions$: Observable<DiscussionRequest[]> = this.discussionsSubject.asObservable();

  private loadRequests(): DiscussionRequest[] {
    if (typeof window === 'undefined') return [...DEFAULT_REQUESTS];
    try {
      const stored = localStorage.getItem(STORAGE_KEY_REQUESTS);
      return stored ? JSON.parse(stored) : [...DEFAULT_REQUESTS];
    } catch (e) {
      return [...DEFAULT_REQUESTS];
    }
  }

  private saveRequests(): void {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_REQUESTS, JSON.stringify(this.requests));
        this.discussionsSubject.next([...this.requests]);
        window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      } catch (e) {}
    }
  }

  private getAuthHeaders(): HttpHeaders {
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  // ===== PHASE 2 METHODS =====

  public async getDutyCoverStaff(category: string, excludeUserId: number): Promise<AvailableStaffDto[]> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      throw new Error('API URL not configured');
    }

    try {
      const response = await this.http.get<any>(
        `${apiUrl}/consultations/duty-cover`,
        {
          headers: this.getAuthHeaders(),
          params: { category, excludeUserId: excludeUserId.toString() }
        }
      ).toPromise();

      if (response && response.success && Array.isArray(response.data?.availableStaff)) {
        return response.data.availableStaff;
      }
      return [];
    } catch (error) {
      console.error('Error fetching duty-cover staff:', error);
      return [];
    }
  }

  public async sendExpertDiscussionRequest(dto: SendDiscussionRequestDto): Promise<{ success: boolean; message?: string; requestId?: string }> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      console.error('API URL not configured');
      throw new Error('API URL not configured');
    }

    console.log('=== sendExpertDiscussionRequest - Making HTTP POST request ===');
    console.log('URL:', `${apiUrl}/consultations/send`);
    console.log('Payload:', JSON.stringify(dto, null, 2));

    try {
      const response = await this.http.post<any>(
        `${apiUrl}/consultations/send`,
        dto,
        { headers: this.getAuthHeaders() }
      ).toPromise();

      console.log('=== HTTP Response received ===');
      console.log('Response:', JSON.stringify(response, null, 2));

      if (response && response.success) {
        return { success: true, requestId: response.data, message: response.message };
      }
      
      // API returned a response but success is false
      return { success: false, message: response?.message || 'Failed to send request' };
    } catch (error: any) {
      console.error('=== HTTP Error in sendExpertDiscussionRequest ===');
      console.error('Error object:', error);
      console.error('Error status:', error.status);
      console.error('Error statusText:', error.statusText);
      console.error('Error error:', error.error);
      
      // Extract backend error message if available
      let errorMessage = 'Network error';
      if (error.error?.message) {
        errorMessage = error.error.message;
      } else if (error.error?.errors) {
        // Handle validation errors
        errorMessage = Object.values(error.error.errors).flat().join(', ');
      } else if (error.message) {
        errorMessage = error.message;
      } else if (error.statusText) {
        errorMessage = error.statusText;
      }
      
      return { success: false, message: errorMessage };
    }
  }

  public async startDiscussion(requestId: string): Promise<{ success: boolean; message?: string }> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      throw new Error('API URL not configured');
    }

    try {
      const response = await this.http.post<any>(
        `${apiUrl}/consultations/${requestId}/start`,
        {},
        { headers: this.getAuthHeaders() }
      ).toPromise();

      if (response && response.success) {
        return { success: true, message: response.message };
      }
      return { success: false, message: response?.message || 'Failed to start discussion' };
    } catch (error: any) {
      console.error('Error starting discussion:', error);
      return { success: false, message: error.error?.message || 'Network error' };
    }
  }

  public async endDiscussion(requestId: string): Promise<{ success: boolean; message?: string }> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      throw new Error('API URL not configured');
    }

    try {
      const response = await this.http.post<any>(
        `${apiUrl}/consultations/${requestId}/end`,
        {},
        { headers: this.getAuthHeaders() }
      ).toPromise();

      if (response && response.success) {
        return { success: true, message: response.message };
      }
      return { success: false, message: response?.message || 'Failed to end discussion' };
    } catch (error: any) {
      console.error('Error ending discussion:', error);
      return { success: false, message: error.error?.message || 'Network error' };
    }
  }

  public async getActiveDiscussion(): Promise<ActiveDiscussionResponseDto> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) {
      return { hasActiveDiscussion: false };
    }

    try {
      const response = await this.http.get<any>(
        `${apiUrl}/consultations/active`,
        {
          headers: this.getAuthHeaders()
        }
      ).toPromise();

      if (response && response.success) {
        return response.data;
      }
      return { hasActiveDiscussion: false };
    } catch (error) {
      console.error('Error fetching active discussion:', error);
      return { hasActiveDiscussion: false };
    }
  }

  // ===== LEGACY METHODS =====

  public getRequests(): DiscussionRequest[] {
    return [...this.requests];
  }

  public async getDoctorRequests(doctorDbId: number | string): Promise<DiscussionRequest[]> {
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${apiUrl}/consultations/doctor/${encodeURIComponent(String(doctorDbId))}`, { headers });
        if (res.ok) {
          const body = await res.json();
          if (body.success && Array.isArray(body.data)) {
            return body.data as DiscussionRequest[];
          }
        }
      } catch (err) {
        console.warn('API getDoctorRequests fallback to local:', err);
      }
    }

    try {
      const { data, error } = await this.supabase.rpc('get_doctor_discussion_requests', {
        p_doctor_id: doctorDbId,
      });
      if (!error && Array.isArray(data)) {
        return data as DiscussionRequest[];
      }
    } catch (e) {
      console.warn('RPC get_doctor_discussion_requests fallback to local:', e);
    }
    return this.requests.filter(
      (r) => String(r.toDoctorId) === String(doctorDbId) || String(r.fromDoctorId) === String(doctorDbId)
    );
  }

  public async getPendingCount(doctorDbId: number | string): Promise<number> {
    try {
      const requests = await this.getDoctorRequests(doctorDbId);
      return requests.filter(
        (r) => r.status === 'pending' && String(r.toDoctorId) === String(doctorDbId)
      ).length;
    } catch (e) {
      return 0;
    }
  }

  public sendRequest(requestData: Omit<DiscussionRequest, 'id' | 'createdAt' | 'status'>): DiscussionRequest {
    const newReq: DiscussionRequest = {
      ...requestData,
      id: `req-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      timestampStr: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
    this.requests.unshift(newReq);
    this.saveRequests();

    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        fetch(`${apiUrl}/consultations/send-legacy`, {
          method: 'POST',
          headers,
          body: JSON.stringify(newReq),
        }).catch(() => {});
      } catch (e) {}
    }

    return newReq;
  }

  public updateRequestStatus(requestId: string, status: DiscussionRequest['status']): void {
    const req = this.requests.find((r) => r.id === requestId);
    if (req) {
      req.status = status;
      this.saveRequests();

      const apiUrl = resolveApiUrl();
      if (apiUrl) {
        try {
          const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (token) headers['Authorization'] = `Bearer ${token}`;
          fetch(`${apiUrl}/consultations/${encodeURIComponent(requestId)}/status`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({ status }),
          }).catch(() => {});
        } catch (e) {}
      }
    }
  }

  public reassignDoctor(requestId: string, newDoctor: { id: string; name: string }): void {
    const req = this.requests.find((r) => r.id === requestId);
    if (req) {
      req.toDoctorId = newDoctor.id;
      req.toDoctorName = newDoctor.name;
      req.status = 'reassigned';
      this.saveRequests();

      const apiUrl = resolveApiUrl();
      if (apiUrl) {
        try {
          const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (token) headers['Authorization'] = `Bearer ${token}`;
          fetch(`${apiUrl}/consultations/${encodeURIComponent(requestId)}/reassign`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ newDoctorId: newDoctor.id, newDoctorName: newDoctor.name }),
          }).catch(() => {});
        } catch (e) {}
      }
    }
  }

  public acceptRequest(requestId: string, doctorId?: any): void {
    this.updateRequestStatus(requestId, 'in_consultation');
  }

  public rejectRequest(requestId: string): void {
    this.updateRequestStatus(requestId, 'rejected');
  }

  public completeRequest(requestId: string): void {
    this.updateRequestStatus(requestId, 'completed');
  }
}
