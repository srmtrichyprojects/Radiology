import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface QueuePatient {
  id: number;
  patient: string;
  token: string;
  doctor: string;
  protocol: string;
  room: string;
  wait: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'Waiting' | 'Active' | 'Called' | 'On Hold' | 'In Progress' | 'No Show';
  selected: boolean;
}

@Component({
  selector: 'app-queue-control',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './queue-control.component.html',
  styleUrls: ['./queue-control.component.scss']
})
export class QueueControlComponent implements OnInit {

  // ── Filter state ──────────────────────────────────
  selectedRoom     = 'All Rooms';
  selectedStatus   = 'All statuses';
  selectedPriority = 'All priorities';
  searchText       = '';

  // ── Dropdown options ──────────────────────────────
  rooms      = ['All Rooms',    'Room 101', 'Room 102', 'Room 103', 'Room 104'];
  statuses   = ['All statuses', 'Waiting',  'Called',   'In Progress', 'No Show'];
  priorities = ['All priorities', 'P1', 'P2', 'P3', 'P4'];

  // ── Sort state ───────────────────────────────────
  sortColumn: keyof QueuePatient | '' = '';
  sortAsc = true;

  // ── All patients (mock — empty to match screenshot) ──
  allPatients: QueuePatient[] = [];

  // ── Checkbox ─────────────────────────────────────
  allSelected = false;

  ngOnInit(): void {
    // Data starts empty to match the "No patients found." screenshot.
    // Replace with API call when backend is ready.
    this.allPatients = [];
  }

  // ── Map display labels to backend status values ──
  private mapDisplayToBackendStatus(display: string): string {
    const map: Record<string, string> = {
      'In Progress': 'Active',
      'No Show': 'NoShow'
    };
    return map[display] || display;
  }

  // ── Computed filtered + sorted list ──────────────
  get filteredPatients(): QueuePatient[] {
    let list = [...this.allPatients];

    if (this.selectedRoom !== 'All Rooms') {
      list = list.filter(p => p.room === this.selectedRoom);
    }
    if (this.selectedStatus !== 'All statuses') {
      const backendStatus = this.mapDisplayToBackendStatus(this.selectedStatus);
      list = list.filter(p => 
        p.status?.toLowerCase() === backendStatus.toLowerCase()
      );
    }
    if (this.selectedPriority !== 'All priorities') {
      list = list.filter(p => p.priority === this.selectedPriority);
    }
    if (this.searchText.trim()) {
      const q = this.searchText.trim().toLowerCase();
      list = list.filter(p =>
        p.patient.toLowerCase().includes(q) ||
        p.token.toLowerCase().includes(q) ||
        p.doctor.toLowerCase().includes(q)
      );
    }

    if (this.sortColumn) {
      const col = this.sortColumn;
      list.sort((a, b) => {
        const av = String(a[col]);
        const bv = String(b[col]);
        return this.sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }

    return list;
  }

  // ── Sort ─────────────────────────────────────────
  sortBy(col: keyof QueuePatient): void {
    if (this.sortColumn === col) {
      this.sortAsc = !this.sortAsc;
    } else {
      this.sortColumn = col;
      this.sortAsc = true;
    }
  }

  // ── Select all ───────────────────────────────────
  toggleSelectAll(): void {
    this.allSelected = !this.allSelected;
    this.filteredPatients.forEach(p => (p.selected = this.allSelected));
  }

  // ── Transfer patient (placeholder) ───────────────
  transferPatient(): void {
    const selected = this.filteredPatients.filter(p => p.selected);
    if (selected.length === 0) {
      alert('Please select at least one patient to transfer.');
      return;
    }
    console.log('Transfer triggered for:', selected);
    // Wire to backend service when available
  }

  // ── Manual reorder ───────────────────────────────
  moveUp(index: number): void {
    const list = this.filteredPatients;
    if (index > 0) {
      const i = this.allPatients.indexOf(list[index]);
      const j = this.allPatients.indexOf(list[index - 1]);
      [this.allPatients[i], this.allPatients[j]] = [this.allPatients[j], this.allPatients[i]];
    }
  }

  moveDown(index: number): void {
    const list = this.filteredPatients;
    if (index < list.length - 1) {
      const i = this.allPatients.indexOf(list[index]);
      const j = this.allPatients.indexOf(list[index + 1]);
      [this.allPatients[i], this.allPatients[j]] = [this.allPatients[j], this.allPatients[i]];
    }
  }

  // ── Priority badge class ─────────────────────────
  priorityClass(p: string): string {
    const map: Record<string, string> = {
      P1: 'badge-p1', P2: 'badge-p2', P3: 'badge-p3', P4: 'badge-p4'
    };
    return map[p] || '';
  }

  // ── Status badge class ───────────────────────────
  statusClass(s: string): string {
    const map: Record<string, string> = {
      Waiting: 'status-waiting', Active: 'status-active',
      Called: 'status-called',   'On Hold': 'status-hold'
    };
    return map[s] || '';
  }
}
