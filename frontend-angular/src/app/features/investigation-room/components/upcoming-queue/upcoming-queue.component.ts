import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-upcoming-queue',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './upcoming-queue.component.html',
  styleUrls: ['./upcoming-queue.component.css']
})
export class UpcomingQueueComponent {
  @Input() queue: any[] = [];
  @Input() selectedTokenId: any = null;
  @Output() selectToken = new EventEmitter<any>();

  readonly priorityClass: Record<string, string> = {
    P1: 'uq-priority--p1',
    P2: 'uq-priority--p2',
    P3: 'uq-priority--p3',
    P4: 'uq-priority--p4',
  };

  readonly statusClass: Record<string, string> = {
    Waiting: 'uq-status--waiting',
    Called: 'uq-status--called',
    Active: 'uq-status--active',
  };

  handleRowClick(id: any) {
    this.selectToken.emit(this.selectedTokenId === id ? null : id);
  }
}
