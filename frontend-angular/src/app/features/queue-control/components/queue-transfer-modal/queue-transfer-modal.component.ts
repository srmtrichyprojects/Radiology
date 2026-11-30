import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { getReadableRoomName } from '../../../../core/utils/wait-calculation.util';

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
  @Input() isTransferring: boolean = false;
  @Input() transferError: string | null = null;

  @Output() confirm = new EventEmitter<{ targetRoomId: string; reason?: string }>();
  @Output() close = new EventEmitter<void>();

  targetRoom: string = '';
  reason: string = '';
  validationError: string | null = null;
  showConfirmationDialog: boolean = false;

  constructor(private cdr: ChangeDetectorRef) {}

  get destinationRooms(): any[] {
    return (this.rooms || []).filter(r => {
      const id = (r?.id || '').toLowerCase();
      const name = (r?.name || '').toLowerCase();
      const modality = (r?.modality || '').toLowerCase();
      const displayName = this.getRoomDisplayName(r).toLowerCase();
      return (
        id !== 'room-dop601' &&
        id !== 'dop601' &&
        name !== 'dop601' &&
        modality !== 'doppler' &&
        !displayName.includes('doppler')
      );
    });
  }

  ngOnInit() {
    const firstPatientRoomId = this.patients[0]?.roomId || this.patients[0]?.room_id;
    // Pre-select an alternate destination room from available destination rooms
    const other = this.destinationRooms.find(r => r.id !== firstPatientRoomId);
    this.targetRoom = other?.id || this.destinationRooms[0]?.id || '';
  }

  getRoomDisplayName(r: any): string {
    return getReadableRoomName(r?.name || r?.id);
  }

  getPatientRoom(p: any): string {
    return getReadableRoomName(p?.room || p?.roomId || p?.room_id);
  }

  get currentRooms(): string {
    const unique = Array.from(new Set(this.patients.map(p => this.getPatientRoom(p))));
    return unique.join(', ') || '-';
  }

  get targetName(): string {
    const room = this.rooms.find(r => r.id === this.targetRoom);
    return getReadableRoomName(room?.name || room?.id || this.targetRoom);
  }

  get patientNamesDisplay(): string {
    return this.patients.map(p => p.patientName || p.name || 'Patient').join(', ');
  }

  get tokenNumbersDisplay(): string {
    return this.patients.map(p => p.tokenNumber || p.token_number || '').filter(Boolean).join(', ');
  }

  get isSameRoom(): boolean {
    if (!this.targetRoom || this.patients.length === 0) return false;
    return this.patients.every(p => {
      const pRoomId = p.roomId || p.room_id;
      const pRoomName = this.getPatientRoom(p);
      return pRoomId === this.targetRoom || pRoomName === this.targetName;
    });
  }

  onTargetRoomChange() {
    this.validationError = null;
    this.cdr.detectChanges();
  }

  onInitiateTransfer() {
    this.validationError = null;

    if (!this.targetRoom) {
      this.validationError = 'Please select a destination room.';
      this.cdr.detectChanges();
      return;
    }

    if (this.isSameRoom) {
      this.validationError = 'Cannot transfer patient(s) to the same room. Please select a different destination room.';
      this.cdr.detectChanges();
      return;
    }

    this.showConfirmationDialog = true;
    this.cdr.detectChanges();
  }

  onCancelConfirmation() {
    this.showConfirmationDialog = false;
    this.cdr.detectChanges();
  }

  onExecuteTransfer() {
    if (this.isTransferring) return;
    this.confirm.emit({
      targetRoomId: this.targetRoom,
      reason: this.reason?.trim()
    });
    this.cdr.detectChanges();
  }

  onCloseModal() {
    if (this.isTransferring) return;
    this.showConfirmationDialog = false;
    this.close.emit();
    this.cdr.detectChanges();
  }
}
