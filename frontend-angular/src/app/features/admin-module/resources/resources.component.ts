import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { resolveApiUrl } from '../../../core/services/api-url.helper';

export type ResourceStatus = 'Operational' | 'Pending Lock' | 'Locked' | 'Maintenance';

export interface Resource {
  id: string;
  room: string;
  modality: string;
  machineId: string;
  machineName: string;
  assignedDoctor: string;
  status: ResourceStatus;
  locked: boolean;      // drives Lock vs Unlock button
}

const MODALITIES = ['CT', 'Mammography', 'MRI', 'Ultrasound', 'X-Ray'];
const DOCTORS = [
  'Dr. Anjali Nair', 'Dr. Lakshmi Iyer', 'Dr. Venkatesh Prabhu',
  'Dr. Ramesh Kumar', 'Dr. Anitha Kumar', 'Dr. Suresh Babu', 'Pradeep'
];

@Component({
  selector: 'app-resources',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './resources.component.html',
  styleUrls: ['./resources.component.scss']
})
export class ResourcesComponent implements OnInit {

  /* ── Dropdown options ───────────────────────────── */
  modalityOptions = ['All Modalities', ...MODALITIES];
  doctorOptions   = DOCTORS;

  /* ── Filter state ──────────────────────────────── */
  selectedModality = 'All Modalities';

  resources: Resource[] = [
    {
      id: '1',
      room: 'CT Scan Room 1',
      modality: 'CT',
      machineId: 'MAC-CT-1',
      machineName: 'Philips 128 Slice CT',
      assignedDoctor: 'Dr. Anjali Nair',
      status: 'Operational',
      locked: false
    },
    {
      id: '2',
      room: 'Mammography Room 1',
      modality: 'Mammography',
      machineId: 'MAC-MAM-1',
      machineName: 'Hologic Mammography',
      assignedDoctor: 'Dr. Lakshmi Iyer',
      status: 'Operational',
      locked: false
    },
    {
      id: '3',
      room: 'MRI Room 1',
      modality: 'MRI',
      machineId: 'MAC-MRI-1',
      machineName: 'Siemens 3T MRI',
      assignedDoctor: 'Dr. Venkatesh Prabhu',
      status: 'Operational',
      locked: false
    },
    {
      id: '4',
      room: 'Ultrasound Room 1',
      modality: 'Ultrasound',
      machineId: 'MAC-USG-1',
      machineName: 'GE Voluson USG',
      assignedDoctor: 'Dr. Ramesh Kumar',
      status: 'Operational',
      locked: false
    },
    {
      id: '5',
      room: 'X-Ray Room 1',
      modality: 'X-Ray',
      machineId: 'MAC-XR-1',
      machineName: 'Siemens Digital X-Ray',
      assignedDoctor: 'Pradeep',
      status: 'Operational',
      locked: false
    }
  ];

  ngOnInit(): void {
    this.loadResources();
  }

  async loadResources(): Promise<void> {
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/machines`, { headers });
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const roomNameMap: Record<string, string> = {
          'room-ct301': 'CT Scan Room 1',
          'room-mam501': 'Mammography Room 1',
          'room-mri401': 'MRI Room 1',
          'room-usg101': 'Ultrasound Room 1',
          'room-xray201': 'X-Ray Room 1'
        };
        const modalityMap: Record<string, string> = {
          'ct': 'CT',
          'mammogram': 'Mammography',
          'mri': 'MRI',
          'ultrasound': 'Ultrasound',
          'xray': 'X-Ray'
        };

        this.resources = json.data
          .filter((m: any) => (m.modality || '').toLowerCase() !== 'doppler' && m.id !== 'MCH-DOP-01')
          .map((m: any, idx: number) => {
            const isPending = m.approvalStatus === 'Pending Approval';
            const isLocked = (m.status || '').toLowerCase() === 'locked';
            let status: ResourceStatus = 'Operational';
            if (isPending) {
              status = 'Pending Lock';
            } else if (isLocked) {
              status = 'Locked';
            } else if ((m.status || '').toLowerCase() === 'maintenance') {
              status = 'Maintenance';
            }

            return {
              id: String(idx + 1),
              room: roomNameMap[m.room] || m.room || 'Room',
              modality: modalityMap[(m.modality || '').toLowerCase()] || m.modality,
              machineId: (m.id || '').toUpperCase(),
              machineName: m.name,
              assignedDoctor: m.doctor || 'Dr. Anjali Nair',
              status: status,
              locked: isLocked
            };
          });
      }
    } catch (err) {
      console.warn('Error loading admin resources:', err);
    }
  }

  /* ── Filtered list ─────────────────────────────── */
  get filtered(): Resource[] {
    if (this.selectedModality === 'All Modalities') return this.resources;
    return this.resources.filter(r => r.modality === this.selectedModality);
  }

  /* ── Create Resource modal ─────────────────────── */
  showCreateModal = false;
  createForm = this.emptyCreateForm();

  emptyCreateForm() {
    return { room: '', modality: '', machineId: '', machineName: '', assignedDoctor: '' };
  }

  openCreate(): void {
    this.createForm = this.emptyCreateForm();
    this.showCreateModal = true;
  }

  saveCreate(): void {
    if (!this.createForm.room.trim() || !this.createForm.machineId.trim()) {
      alert('Room and Machine ID are required.');
      return;
    }
    this.resources = [...this.resources, {
      id: String(Date.now()),
      room: this.createForm.room,
      modality: this.createForm.modality,
      machineId: this.createForm.machineId,
      machineName: this.createForm.machineName,
      assignedDoctor: this.createForm.assignedDoctor,
      status: 'Operational',
      locked: false
    }];
    this.showCreateModal = false;
  }

  /* ── Edit modal ────────────────────────────────── */
  showEditModal = false;
  editForm: any = {};
  editingId = '';

  openEdit(r: Resource): void {
    this.editingId = r.id;
    this.editForm = {
      room: r.room, modality: r.modality, machineId: r.machineId,
      machineName: r.machineName, assignedDoctor: r.assignedDoctor
    };
    this.showEditModal = true;
  }

  saveEdit(): void {
    this.resources = this.resources.map(r =>
      r.id === this.editingId ? { ...r, ...this.editForm } : r
    );
    this.showEditModal = false;
  }

  /* ── Assign Doctor modal ───────────────────────── */
  showAssignModal = false;
  assignDoctor = '';
  assigningId  = '';

  openAssign(r: Resource): void {
    this.assigningId  = r.id;
    this.assignDoctor = r.assignedDoctor;
    this.showAssignModal = true;
  }

  saveAssign(): void {
    this.resources = this.resources.map(r =>
      r.id === this.assigningId ? { ...r, assignedDoctor: this.assignDoctor } : r
    );
    this.showAssignModal = false;
  }

  /* ── Lock / Unlock ─────────────────────────────── */
  async toggleLock(r: Resource): Promise<void> {
    const newLocked = !r.locked;
    this.resources = this.resources.map(res => {
      if (res.id !== r.id) return res;
      return { ...res, locked: newLocked, status: newLocked ? 'Locked' : 'Operational' };
    });

    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`${apiUrl}/machines/set-lock?machineId=${encodeURIComponent(r.machineId)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ locked: newLocked, reason: newLocked ? 'Locked by Admin' : '', requestedBy: 'Admin' })
      });
      await this.loadResources();
    } catch (err) {
      console.warn('Failed to persist lock toggle:', err);
    }
  }

  /* ── Helpers ───────────────────────────────────── */
  statusClass(status: ResourceStatus): string {
    if (status === 'Pending Lock') return 'status-pending';
    if (status === 'Locked')       return 'status-locked';
    if (status === 'Maintenance')  return 'status-maint';
    return 'status-operational';
  }

  get modalityList() { return MODALITIES; }
  get doctorList()   { return DOCTORS; }
}
