import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface QueueRow {
  id: any;
  tokenNumber: string;
  patientId: any;
  patientName: string;
  patientUhid: string;
  doctorName: string;
  doctorId: any;
  protocol: string;
  room: string;
  roomId: string;
  status: string;
  statusDisplay: string;
  queue: string;
  wait: string;
  waitMinutes: number;
  isOverrun: boolean;
  priority: string;
  queueEnteredAt?: string;
  createdAt?: string;
}

@Component({
  selector: 'app-queue-table',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './queue-table.component.html',
  styleUrls: ['./queue-table.component.css']
})
export class QueueTableComponent {
  @Input() rows: QueueRow[] = [];
  @Input() selectedIds: any[] = [];
  @Input() loading: boolean = false;

  @Output() selectIds = new EventEmitter<any[]>();
  @Output() openChangePriority = new EventEmitter<QueueRow>();
  @Output() moveUp = new EventEmitter<QueueRow>();
  @Output() moveDown = new EventEmitter<QueueRow>();

  sortConfig: { key: string | null; direction: 'asc' | 'desc' } = { key: null, direction: 'asc' };

  get sortedRows(): QueueRow[] {
    if (!this.sortConfig.key) return this.rows;
    const key = this.sortConfig.key as keyof QueueRow;
    const direction = this.sortConfig.direction;
    const result = [...this.rows];

    result.sort((a, b) => {
      if (key === 'wait') {
        const wa = a.waitMinutes ?? (a.status === 'active' ? -1 : a.status === 'called' ? 0 : 9999);
        const wb = b.waitMinutes ?? (b.status === 'active' ? -1 : b.status === 'called' ? 0 : 9999);
        return direction === 'asc' ? wa - wb : wb - wa;
      }
      const va = a[key] ?? '';
      const vb = b[key] ?? '';
      if (typeof va === 'string' && typeof vb === 'string') {
        return direction === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      if (typeof va === 'number' && typeof vb === 'number') {
        return direction === 'asc' ? va - vb : vb - va;
      }
      return 0;
    });

    return result;
  }

  handleSort(key: string) {
    this.sortConfig = {
      key,
      direction: this.sortConfig.key === key && this.sortConfig.direction === 'asc' ? 'desc' : 'asc'
    };
  }

  get allSelected(): boolean {
    return this.sortedRows.length > 0 && this.selectedIds.length === this.sortedRows.length;
  }

  toggleSelectAll(checked: boolean) {
    this.selectIds.emit(checked ? this.sortedRows.map(r => r.id) : []);
  }

  toggleSelect(id: any) {
    const next = this.selectedIds.includes(id)
      ? this.selectedIds.filter(i => i !== id)
      : [...this.selectedIds, id];
    this.selectIds.emit(next);
  }

  getStatusClass(queue: string): string {
    switch (queue) {
      case 'inprogress': return 'qt-badge-active';
      case 'waiting': return 'qt-badge-waiting';
      case 'pending': return 'qt-badge-pending';
      case 'noshow':
      case 'no-show': return 'qt-badge-noshow';
      case 'completed': return 'qt-badge-completed';
      default: return '';
    }
  }

  getPrioClass(priority: string): string {
    switch (priority) {
      case 'P1': return 'qt-prio-p1';
      case 'P2': return 'qt-prio-p2';
      case 'P4': return 'qt-prio-p4';
      default: return 'qt-prio-p3';
    }
  }

  getPrioLabel(priority: string): string {
    switch (priority) {
      case 'P1': return 'P1 — Emergency';
      case 'P2': return 'P2 — Clinical';
      case 'P4': return 'P4 — Elective / Planned Care';
      default: return 'P3 — Routine';
    }
  }

  onPriorityEdit(row: QueueRow) {
    this.openChangePriority.emit(row);
  }

  canMoveUp(row: QueueRow, index: number): boolean {
    const st = (row.status || '').toLowerCase();
    if (st === 'active' || st === 'called' || st === 'completed' || st === 'no-show') {
      return false;
    }
    if (index <= 0) return false;
    const prev = this.sortedRows[index - 1];
    const prevSt = (prev.status || '').toLowerCase();
    return (
      prev.roomId === row.roomId &&
      prev.priority === row.priority &&
      (prevSt === 'waiting' || prevSt === 'pending')
    );
  }

  canMoveDown(row: QueueRow, index: number): boolean {
    const st = (row.status || '').toLowerCase();
    if (st === 'active' || st === 'called' || st === 'completed' || st === 'no-show') {
      return false;
    }
    if (index >= this.sortedRows.length - 1) return false;
    const next = this.sortedRows[index + 1];
    const nextSt = (next.status || '').toLowerCase();
    return (
      next.roomId === row.roomId &&
      next.priority === row.priority &&
      (nextSt === 'waiting' || nextSt === 'pending')
    );
  }

  onMoveUp(row: QueueRow) {
    this.moveUp.emit(row);
  }

  onMoveDown(row: QueueRow) {
    this.moveDown.emit(row);
  }
}
