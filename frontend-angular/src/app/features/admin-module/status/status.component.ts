import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { resolveApiUrl } from '../../../core/services/api-url.helper';

export type RequestStatus = 'Pending Approval' | 'Approved' | 'Rejected';

export interface AccessRequest {
  reqId: string;
  machineId: string;
  name: string;
  request: string;
  reason: string;
  requestedBy: string;
  requestedDate: string;
  status: RequestStatus;
  remarks: string;
}

@Component({
  selector: 'app-status',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './status.component.html',
  styleUrls: ['./status.component.scss']
})
export class StatusComponent implements OnInit {

  requests: AccessRequest[] = [];
  isProcessing: boolean = false;

  ngOnInit(): void {
    this.loadRequests();
  }

  async loadRequests(): Promise<void> {
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/machines/lock-requests`, { headers });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        this.requests = json.data;
      }
    } catch (err) {
      console.warn('Error loading lock requests:', err);
    }
  }

  async approve(row: AccessRequest): Promise<void> {
    if (row.status !== 'Pending Approval' || this.isProcessing) return;
    this.isProcessing = true;
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/machines/lock-requests/${row.reqId}/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ remarks: 'Approved by Admin' })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || 'Failed to approve request.');
        return;
      }
      row.status = 'Approved';
      row.remarks = 'Approved by Admin';
      await this.loadRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to approve request.');
    } finally {
      this.isProcessing = false;
    }
  }

  async reject(row: AccessRequest): Promise<void> {
    if (row.status !== 'Pending Approval' || this.isProcessing) return;
    this.isProcessing = true;
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/machines/lock-requests/${row.reqId}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ remarks: 'Rejected by Admin' })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || 'Failed to reject request.');
        return;
      }
      row.status = 'Rejected';
      row.remarks = 'Rejected by Admin';
      await this.loadRequests();
    } catch (err: any) {
      alert(err.message || 'Failed to reject request.');
    } finally {
      this.isProcessing = false;
    }
  }

  badgeClass(status: RequestStatus): string {
    switch (status) {
      case 'Approved': return 'badge-approved';
      case 'Rejected': return 'badge-rejected';
      default:         return 'badge-pending';
    }
  }
}
