import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService, Machine } from '../services/dashboard.service';

@Component({
  selector: 'app-machines-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './machines-tab.component.html',
  styleUrls: ['./machines-tab.component.scss']
})
export class MachinesTabComponent implements OnInit {
  machines: Machine[] = [];
  loading = false;
  showLockModal = false;
  showMachineModal = false;
  selectedMachine: Machine | null = null;
  editingMachine: Machine | null = null;
  lockReason = '';
  form: any = this.emptyForm();

  modalities = ['MRI', 'CT', 'X-Ray', 'Ultrasound', 'PET', 'Mammography'];
  rooms = ['Room 101', 'Room 102', 'Room 103', 'Room 104', 'Room 105'];

  constructor(private svc: DashboardService) {}

  ngOnInit(): void { this.loadMachines(); }

  async loadMachines(): Promise<void> {
    this.loading = true;
    try { this.machines = await this.svc.getMachines(); }
    finally { this.loading = false; }
  }

  emptyForm() {
    return { id: '', name: '', room: '', modality: '', status: 'active' };
  }

  statusTone(status: string): string {
    const v = (status || '').toLowerCase();
    if (v === 'active') return 'success';
    if (v === 'locked') return 'neutral';
    if (v === 'maintenance') return 'danger';
    return 'warning';
  }

  lockMachine(m: Machine): void { this.selectedMachine = m; this.lockReason = ''; this.showLockModal = true; }
  unlockMachine(m: Machine): void { this.machines = this.machines.map(x => x.id === m.id ? { ...x, status: 'active', lockReason: '' } : x); }

  confirmLock(): void {
    if (!this.lockReason.trim()) { alert('Please enter a lock reason.'); return; }
    this.machines = this.machines.map(m =>
      m.id === this.selectedMachine!.id ? { ...m, status: 'locked', lockReason: this.lockReason } : m
    );
    this.showLockModal = false;
  }

  openCreate(): void { this.editingMachine = null; this.form = this.emptyForm(); this.showMachineModal = true; }
  openConfigure(m: Machine): void {
    this.editingMachine = m;
    this.form = { id: m.id, name: m.name, room: m.room, modality: m.modality, status: m.status };
    this.showMachineModal = true;
  }

  saveMachine(): void {
    if (!this.form.id || !this.form.name) { alert('Please fill required fields.'); return; }
    if (this.editingMachine) {
      this.machines = this.machines.map(m =>
        m.id === this.editingMachine!.id ? { ...m, ...this.form } : m
      );
    } else {
      if (this.machines.some(m => m.id.toLowerCase() === this.form.id.toLowerCase())) {
        alert('Machine ID already exists.'); return;
      }
      this.machines = [...this.machines, { ...this.form, lockReason: '' }];
    }
    this.showMachineModal = false;
  }
}
