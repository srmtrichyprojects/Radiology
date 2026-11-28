import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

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
export class ResourcesComponent {

  /* ── Dropdown options ───────────────────────────── */
  modalityOptions = ['All Modalities', ...MODALITIES];
  doctorOptions   = DOCTORS;

  /* ── Filter state ──────────────────────────────── */
  selectedModality = 'All Modalities';

  /* ── Mock data — exact 5 rows from screenshot ─── */
  resources: Resource[] = [
    {
      id: '1',
      room: 'CT Scan Room 1',
      modality: 'CT',
      machineId: 'MAC-CT-1',
      machineName: 'Philips 128 Slice CT',
      assignedDoctor: 'Dr. Anjali Nair',
      status: 'Pending Lock',
      locked: false
    },
    {
      id: '2',
      room: 'Mammography Room 1',
      modality: 'Mammography',
      machineId: 'MAC-MAM-1',
      machineName: 'Hologic Mammography',
      assignedDoctor: 'Dr. Lakshmi Iyer',
      status: 'Pending Lock',
      locked: true       // shows Unlock button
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
  toggleLock(r: Resource): void {
    this.resources = this.resources.map(res => {
      if (res.id !== r.id) return res;
      const locked = !res.locked;
      return { ...res, locked, status: locked ? 'Locked' : 'Operational' };
    });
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
