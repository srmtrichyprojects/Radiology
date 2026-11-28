import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface PriorityOption {
  value: string;
  title: string;
  subtitle: string;
  color: string;
  bg: string;
  border: string;
}

export interface PrioritySavePayload {
  tokenId: any;
  patientId: any;
  oldPriority: string;
  newPriority: string;
  reason: string;
  changedAt: string;
}

@Component({
  selector: 'app-change-priority-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-priority-modal.component.html',
  styleUrls: ['./change-priority-modal.component.css']
})
export class ChangePriorityModalComponent implements OnChanges {
  @Input() show: boolean = false;
  @Input() patient: any = null;

  @Output() save = new EventEmitter<PrioritySavePayload>();
  @Output() close = new EventEmitter<void>();

  selectedPriority: string = '';
  reason: string = '';
  validationError: string = '';

  readonly priorityOptions: PriorityOption[] = [
    { value: 'P1', title: 'P1', subtitle: 'Emergency / Life-Threatening', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
    { value: 'P2', title: 'P2', subtitle: 'Clinical Priority', color: '#ea580c', bg: '#fff7ed', border: '#fed7aa' },
    { value: 'P3', title: 'P3', subtitle: 'Routine Care', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  ];

  readonly priorityLabels: Record<string, string> = {
    P1: 'Emergency / Life-Threatening',
    P2: 'Clinical Priority',
    P3: 'Routine Care',
    P4: 'Elective / Planned Care',
  };

  ngOnChanges(changes: SimpleChanges): void {
    if (this.patient && this.show) {
      this.selectedPriority = this.patient.priority === 'P4' ? '' : (this.patient.priority || 'P3');
      this.reason = '';
      this.validationError = '';
    }
  }

  get isSamePriority(): boolean {
    return this.selectedPriority === this.patient?.priority;
  }

  get isSaveDisabled(): boolean {
    return !this.selectedPriority || this.isSamePriority || !this.reason.trim();
  }

  get currentPriorityLabel(): string {
    const prio = this.patient?.priority || 'P3';
    return this.priorityLabels[prio] || prio;
  }

  selectPriority(val: string) {
    this.selectedPriority = val;
    this.validationError = '';
  }

  onReasonChange() {
    if (this.reason.trim()) {
      this.validationError = '';
    }
  }

  handleSave() {
    if (this.isSamePriority) return;

    if (!this.reason.trim()) {
      this.validationError = 'Please enter a clinical or operational reason.';
      return;
    }

    this.save.emit({
      tokenId: this.patient.id,
      patientId: this.patient.patientId,
      oldPriority: this.patient.priority,
      newPriority: this.selectedPriority,
      reason: this.reason.trim(),
      changedAt: new Date().toISOString(),
    });
  }

  onCloseModal() {
    this.close.emit();
  }
}
