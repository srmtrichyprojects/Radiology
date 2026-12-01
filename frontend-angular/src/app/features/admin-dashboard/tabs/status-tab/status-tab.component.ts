import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { TokenService } from '../../../../core/services/token.service';
import { AuthService } from '../../../../core/services/auth.service';
import { resolveApiUrl } from '../../../../core/services/api-url.helper';

@Component({
  selector: 'app-status-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './status-tab.component.html',
  styleUrls: ['./status-tab.component.css']
})
export class StatusTabComponent implements OnInit {
  @Input() loggedInUser: any = null;

  lockRequests: any[] = [];
  loading: boolean = true;

  showRejectModal: boolean = false;
  targetRequest: any = null;
  rejectionReason: string = '';

  constructor(
    private supabase: SupabaseService,
    private tokenService: TokenService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.fetchLockRequests();
  }

  get adminDbId(): number {
    const user = this.loggedInUser || this.authService.currentUser;
    return (user?.id && typeof user.id === 'number') ? user.id : 38;
  }

  async fetchLockRequests(): Promise<void> {
    try {
      this.loading = true;
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/machines/lock-requests`, { headers });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        this.lockRequests = json.data;
        return;
      }
    } catch (err) {
      console.warn('Backend fetch lock requests failed, trying Supabase RPC fallback:', err);
    }

    try {
      const { data, error } = await this.supabase.client.rpc('get_machine_lock_requests');
      if (!error && Array.isArray(data)) {
        this.lockRequests = data;
      } else {
        this.lockRequests = [];
      }
    } catch (err) {
      console.warn('Error fetching lock requests:', err);
      this.lockRequests = [];
    } finally {
      this.loading = false;
    }
  }

  getStatusClass(status?: string): string {
    switch ((status || '').toLowerCase()) {
      case 'pending approval':
      case 'pending':
        return 'badge--warning';
      case 'approved':
        return 'badge--success';
      case 'rejected':
        return 'badge--danger';
      default:
        return 'badge--neutral';
    }
  }

  async handleApprove(req: any): Promise<void> {
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const reqId = req.reqId || req.requestId || req.id;
      const res = await fetch(`${apiUrl}/machines/lock-requests/${reqId}/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ adminId: this.adminDbId, remarks: 'Approved by Admin' })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || 'Failed to approve lock request.');
        return;
      }

      this.tokenService.setMachineLock(req.machineId || req.targetId, true, req.reason);
      req.status = 'Approved';
      req.remarks = 'Approved by Admin';
      await this.fetchLockRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to approve lock request.');
    }
  }

  openRejectModal(req: any): void {
    this.targetRequest = req;
    this.rejectionReason = '';
    this.showRejectModal = true;
  }

  async confirmReject(): Promise<void> {
    if (!this.rejectionReason.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }

    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const reqId = this.targetRequest.reqId || this.targetRequest.requestId || this.targetRequest.id;
      const res = await fetch(`${apiUrl}/machines/lock-requests/${reqId}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ adminId: this.adminDbId, remarks: this.rejectionReason.trim() })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || 'Failed to reject lock request.');
        return;
      }

      this.targetRequest.status = 'Rejected';
      this.targetRequest.remarks = this.rejectionReason.trim();
      this.showRejectModal = false;
      this.targetRequest = null;
      await this.fetchLockRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to reject lock request.');
    }
  }
}
