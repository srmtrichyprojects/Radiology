import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { TokenService } from '../../../../core/services/token.service';
import { AuthService } from '../../../../core/services/auth.service';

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
      const { data, error } = await this.supabase.client.rpc('get_machine_lock_requests');
      if (!error && Array.isArray(data)) {
        this.lockRequests = data;
      } else {
        // Fallback default mock request if database is empty/fresh
        this.lockRequests = [
          {
            id: 'req-001',
            requestId: 'REQ-MCH-001',
            targetId: 'mch-002',
            targetName: 'CT Scanner',
            reason: 'Calibration Required',
            requestedBy: 'Dr. Priya Sharma',
            requestedDate: '2026-07-22 09:15 AM',
            status: 'Pending Approval',
            remarks: ''
          }
        ];
      }
    } catch (err) {
      console.warn('Error fetching lock requests:', err);
      this.lockRequests = [
        {
          id: 'req-001',
          requestId: 'REQ-MCH-001',
          targetId: 'mch-002',
          targetName: 'CT Scanner',
          reason: 'Calibration Required',
          requestedBy: 'Dr. Priya Sharma',
          requestedDate: '2026-07-22 09:15 AM',
          status: 'Pending Approval',
          remarks: ''
        }
      ];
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
      await this.supabase.client.rpc('approve_machine_lock_request', {
        p_request_id: req.id || req.requestId,
        p_admin_id: this.adminDbId,
        p_remarks: 'Approved by Admin',
      });

      this.tokenService.setMachineLock(req.targetId, true, req.reason);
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
      await this.supabase.client.rpc('reject_machine_lock_request', {
        p_request_id: this.targetRequest.id || this.targetRequest.requestId,
        p_admin_id: this.adminDbId,
        p_remarks: this.rejectionReason.trim(),
      });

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
