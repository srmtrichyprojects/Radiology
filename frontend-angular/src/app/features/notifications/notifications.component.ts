import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { ConsultationService } from '../../core/services/consultation.service';

const DEV_DATABASE_USERS = [
  { id: 37, employee_id: 'EMP-037', name: 'Dr. L. Meenakshi', role: 'HOD', active: true },
  { id: 38, employee_id: 'EMP-038', name: 'System Admin', role: 'Admin', active: true },
];

function resolveDoctorDbId(userObj: any, staffList: any[] = []): number | null {
  if (!userObj) return null;

  const candidateUsers = [
    ...staffList,
    ...DEV_DATABASE_USERS.filter((devU) => !staffList.some((u) => Number(u.id) === Number(devU.id))),
  ];

  if (userObj.employee_id) {
    const match = candidateUsers.find(
      (u) => u.employee_id && String(u.employee_id).toLowerCase() === String(userObj.employee_id).toLowerCase()
    );
    if (match) return match.id;
  }

  if (userObj.email) {
    const match = candidateUsers.find(
      (u) => u.email && u.email.toLowerCase() === userObj.email.toLowerCase()
    );
    if (match) return match.id;
  }

  if (userObj.id && !isNaN(Number(userObj.id))) {
    const match = candidateUsers.find((u) => Number(u.id) === Number(userObj.id));
    if (match) return match.id;
  }

  const nameToMatch = (userObj.name || userObj.doctorName || '').trim().toLowerCase();
  if (nameToMatch) {
    const cleanName = (n: string) => (n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const targetClean = cleanName(nameToMatch);
    const match = candidateUsers.find((u) => cleanName(u.name) === targetClean);
    if (match) return match.id;
  }

  const docIdStr = String(userObj.doctorId || userObj.userId || '');
  const numMatch = docIdStr.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    const match = candidateUsers.find((u) => Number(u.id) === num);
    if (match) return match.id;
  }

  return null;
}

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.css']
})
export class NotificationsComponent implements OnInit, OnDestroy {
  requests: any[] = [];
  activeTab: 'incoming' | 'active' | 'outgoing' | 'all' = 'incoming';
  toastMsg: string | null = null;
  isLoading: boolean = true;
  isProcessing: boolean = false;
  currentDoctorDbId: number | null = null;
  loggedInUser: any = null;

  private toastTimer: any = null;
  private pollTimer: any = null;

  constructor(
    private authService: AuthService,
    private supabase: SupabaseService,
    private consultationService: ConsultationService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.subscribe((user: any) => {
      this.loggedInUser = user;
      this.initUserAndRequests();
    });

    this.pollTimer = setInterval(() => {
      if (this.currentDoctorDbId) {
        this.fetchDoctorRequests(this.currentDoctorDbId);
      }
    }, 6000);
  }

  ngOnDestroy(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  toast(msg: string): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastMsg = msg;
    this.toastTimer = setTimeout(() => {
      this.toastMsg = null;
    }, 4000);
  }

  async initUserAndRequests(): Promise<void> {
    if (!this.loggedInUser) {
      this.isLoading = false;
      return;
    }

    let staffList: any[] = [];
    try {
      const { data } = await this.supabase.client.rpc('get_active_staff');
      if (data) staffList = data;
    } catch (e) {}

    const resolvedId = resolveDoctorDbId(this.loggedInUser, staffList);
    this.currentDoctorDbId = resolvedId;

    if (resolvedId) {
      await this.fetchDoctorRequests(resolvedId);
    } else {
      this.consultationService.discussions$.subscribe((items: any[]) => {
        this.requests = items;
        this.isLoading = false;
      });
    }
  }

  async fetchDoctorRequests(docId: number): Promise<void> {
    try {
      this.isLoading = true;
      const { data, error } = await this.supabase.client.rpc('get_doctor_discussion_requests', {
        p_doctor_id: docId,
      });

      if (error || !data) {
        this.consultationService.discussions$.subscribe((items: any[]) => {
          this.requests = items;
        });
      } else {
        this.requests = Array.isArray(data) ? data : [];
      }
    } catch (err) {
      this.consultationService.discussions$.subscribe((items: any[]) => {
        this.requests = items;
      });
    } finally {
      this.isLoading = false;
    }
  }

  get pendingIncomingRequests(): any[] {
    if (!this.currentDoctorDbId) return [];
    return this.requests.filter(
      (r) => Number(r.toDoctorId) === Number(this.currentDoctorDbId) && r.status === 'pending'
    );
  }

  get activeConsultations(): any[] {
    if (!this.currentDoctorDbId) return [];
    return this.requests.filter(
      (r) =>
        (Number(r.toDoctorId) === Number(this.currentDoctorDbId) ||
          Number(r.fromDoctorId) === Number(this.currentDoctorDbId)) &&
        r.status === 'in_consultation'
    );
  }

  get outgoingRequests(): any[] {
    if (!this.currentDoctorDbId) return [];
    return this.requests.filter(
      (r) => Number(r.fromDoctorId) === Number(this.currentDoctorDbId)
    );
  }

  get hasActiveConsultation(): boolean {
    return this.activeConsultations.length > 0;
  }

  get displayedRequests(): any[] {
    switch (this.activeTab) {
      case 'incoming': return this.pendingIncomingRequests;
      case 'active': return this.activeConsultations;
      case 'outgoing': return this.outgoingRequests;
      case 'all':
      default: return this.requests;
    }
  }

  async handleAcceptClick(request: any): Promise<void> {
    if (!this.currentDoctorDbId) {
      this.toast('Unable to resolve doctor database ID.');
      return;
    }

    if (this.hasActiveConsultation) {
      this.toast('You are already engaged in an active consultation.');
      return;
    }

    try {
      this.isProcessing = true;
      const { error } = await this.supabase.client.rpc('accept_expert_discussion', {
        p_request_id: request.id,
        p_doctor_id: this.currentDoctorDbId,
      });

      if (error) {
        this.consultationService.acceptRequest(request.id, this.currentDoctorDbId);
      }

      this.requests = this.requests.map((r) =>
        r.id === request.id ? { ...r, status: 'in_consultation', updatedAt: new Date().toISOString() } : r
      );

      this.toast(`Consultation accepted with ${request.fromDoctorName} in ${request.fromRoomName}.`);
      window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      await this.fetchDoctorRequests(this.currentDoctorDbId);
    } catch (err: any) {
      this.consultationService.acceptRequest(request.id, this.currentDoctorDbId);
      this.toast('Consultation accepted.');
    } finally {
      this.isProcessing = false;
    }
  }

  async handleRejectClick(requestId: any): Promise<void> {
    if (!this.currentDoctorDbId) return;
    if (!confirm('Are you sure you want to decline this expert discussion request?')) return;

    try {
      this.isProcessing = true;
      const { error } = await this.supabase.client.rpc('reject_expert_discussion', {
        p_request_id: requestId,
        p_doctor_id: this.currentDoctorDbId,
      });

      if (error) {
        this.consultationService.rejectRequest(requestId);
      }

      this.requests = this.requests.map((r) =>
        r.id === requestId ? { ...r, status: 'rejected', updatedAt: new Date().toISOString() } : r
      );

      this.toast('Consultation request declined.');
      window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      await this.fetchDoctorRequests(this.currentDoctorDbId);
    } catch (err: any) {
      this.consultationService.rejectRequest(requestId);
      this.toast('Consultation declined.');
    } finally {
      this.isProcessing = false;
    }
  }

  async handleCompleteClick(request: any): Promise<void> {
    if (!this.currentDoctorDbId) return;

    if (Number(request.toDoctorId) !== Number(this.currentDoctorDbId)) {
      this.toast('Unauthorized: only the target specialist who accepted this consultation can mark it as complete.');
      return;
    }

    if (!confirm('Are you sure you want to conclude and complete this expert discussion?')) return;

    try {
      this.isProcessing = true;
      const { error } = await this.supabase.client.rpc('complete_expert_discussion', {
        p_request_id: request.id,
        p_doctor_id: this.currentDoctorDbId,
      });

      if (error) {
        this.consultationService.completeRequest(request.id);
      }

      this.requests = this.requests.map((r) =>
        r.id === request.id ? { ...r, status: 'completed', updatedAt: new Date().toISOString() } : r
      );

      this.toast('Consultation completed successfully. Both doctors are now available.');
      window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      window.dispatchEvent(new CustomEvent('rms_consultation_update'));
      await this.fetchDoctorRequests(this.currentDoctorDbId);
    } catch (err: any) {
      this.consultationService.completeRequest(request.id);
      this.toast('Consultation completed.');
    } finally {
      this.isProcessing = false;
    }
  }
}
