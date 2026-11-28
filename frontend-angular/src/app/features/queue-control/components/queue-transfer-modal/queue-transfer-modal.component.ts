import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-queue-transfer-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './queue-transfer-modal.component.html',
  styleUrls: ['./queue-transfer-modal.component.css']
})
export class QueueTransferModalComponent implements OnInit {
  @Input() patients: any[] = [];
  @Input() rooms: any[] = [];

  @Output() confirm = new EventEmitter<string>();
  @Output() close = new EventEmitter<void>();

  targetRoom: string = '';
  reason: string = '';

  ngOnInit() {
    const firstRoom = this.patients[0]?.roomId;
    const other = this.rooms.find(r => r.id !== firstRoom);
    this.targetRoom = other?.id || this.rooms[0]?.id || '';
  }

  get currentRooms(): string {
    const unique = Array.from(new Set(this.patients.map(p => p.room)));
    return unique.join(', ') || '-';
  }

  get targetName(): string {
    return this.rooms.find(r => r.id === this.targetRoom)?.name || '...';
  }

  onConfirmTransfer() {
    if (this.targetRoom) {
      this.confirm.emit(this.targetRoom);
    }
  }

  onCloseModal() {
    this.close.emit();
  }
}
