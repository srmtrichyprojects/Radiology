import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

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
export class StatusComponent {

  requests: AccessRequest[] = [
    {
      reqId: 'REQ-MCH-006',
      machineId: 'MAC-MAM-1',
      name: 'Hologic Mammography',
      request: 'Lock',
      reason: 'Machine Maintenance',
      requestedBy: 'HOD',
      requestedDate: '2026-10-29 08:50',
      status: 'Pending Approval',
      remarks: '–'
    },
    {
      reqId: 'REQ-MCH-005',
      machineId: 'MAC-CT-1',
      name: 'Philips 128 Slice CT',
      request: 'Lock',
      reason: 'ghbvj',
      requestedBy: 'HOD',
      requestedDate: '2026-10-29 06:06',
      status: 'Pending Approval',
      remarks: '–'
    }
  ];

  approve(row: AccessRequest): void {
    row.status = 'Approved';
  }

  reject(row: AccessRequest): void {
    row.status = 'Rejected';
  }

  badgeClass(status: RequestStatus): string {
    switch (status) {
      case 'Approved': return 'badge-approved';
      case 'Rejected': return 'badge-rejected';
      default:         return 'badge-pending';
    }
  }
}
