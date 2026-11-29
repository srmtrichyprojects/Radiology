import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { getReadableRoomName } from '../../../../core/utils/wait-calculation.util';

@Component({
  selector: 'app-queue-filters',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './queue-filters.component.html',
  styleUrls: ['./queue-filters.component.css']
})
export class QueueFiltersComponent {
  @Input() rooms: any[] = [];
  @Input() selectedRoom: string = 'all';
  @Input() selectedStatus: string = 'all';
  @Input() selectedPriority: string = 'all';
  @Input() searchQuery: string = '';
  @Input() selectedCount: number = 0;

  @Output() roomChange = new EventEmitter<string>();
  @Output() statusChange = new EventEmitter<string>();
  @Output() priorityChange = new EventEmitter<string>();
  @Output() searchChange = new EventEmitter<string>();
  @Output() transferClick = new EventEmitter<void>();

  readonly statusOptions = [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active' },
    { value: 'called', label: 'Called' },
    { value: 'waiting', label: 'Waiting' },
    { value: 'pending', label: 'Pending' },
    { value: 'completed', label: 'Completed' },
    { value: 'no-show', label: 'No Show' },
  ];

  readonly priorityOptions = [
    { value: 'all', label: 'All priorities' },
    { value: 'P1', label: 'P1' },
    { value: 'P2', label: 'P2' },
    { value: 'P3', label: 'P3' },
    { value: 'P4', label: 'P4' },
  ];

  onSelectRoom(roomId: string) {
    this.roomChange.emit(roomId);
  }

  onSelectStatus(status: string) {
    this.statusChange.emit(status);
  }

  onSelectPriority(priority: string) {
    this.priorityChange.emit(priority);
  }

  onSearch(query: string) {
    this.searchChange.emit(query);
  }

  onTransfer() {
    this.transferClick.emit();
  }

  getRoomDisplayName(r: any): string {
    return getReadableRoomName(r?.name || r?.id);
  }
}
