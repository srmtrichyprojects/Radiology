import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActionPanelComponent } from '../action-panel/action-panel.component';
import { BIO_BREAK_DURATION_SECONDS } from '../../../../core/utils/wait-calculation.util';

@Component({
  selector: 'app-current-patient',
  standalone: true,
  imports: [CommonModule, ActionPanelComponent],
  templateUrl: './current-patient.component.html',
  styleUrls: ['./current-patient.component.css']
})
export class CurrentPatientComponent {
  @Input() patient: any = null;
  @Input() buttonDisabled: any = {};
  @Input() isOnBioBreak: boolean = false;
  @Input() bioBreakSecondsLeft: number = BIO_BREAK_DURATION_SECONDS;

  @Output() call = new EventEmitter<void>();
  @Output() start = new EventEmitter<void>();
  @Output() complete = new EventEmitter<void>();
  @Output() noShow = new EventEmitter<void>();
  @Output() break = new EventEmitter<void>();
  @Output() endBioBreak = new EventEmitter<void>();

  isCollapsed: boolean = false;

  readonly statusClass: Record<string, string> = {
    Active: 'cp-badge--active',
    Scanning: 'cp-badge--active',
    Waiting: 'cp-badge--waiting',
    Called: 'cp-badge--called',
    Completed: 'cp-badge--completed',
  };

  toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
  }

  formatTimer(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
