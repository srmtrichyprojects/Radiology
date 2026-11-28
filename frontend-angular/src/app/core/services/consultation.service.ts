import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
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

@Injectable({
  providedIn: 'root',
})
export class ConsultationService {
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
        fetch(`${apiUrl}/consultations/send`, {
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
