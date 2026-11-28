import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService, Room } from '../services/dashboard.service';

const MODALITIES = ['MRI', 'CT', 'X-Ray', 'Ultrasound', 'PET', 'Mammography'];
const DOCTORS = ['Dr. Anitha Kumar', 'Dr. Suresh Babu', 'Dr. Priya Nair', 'Dr. Rajan', 'Dr. Meena'];

@Component({
  selector: 'app-rooms-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rooms-tab.component.html',
  styleUrls: ['./rooms-tab.component.scss']
})
export class RoomsTabComponent implements OnInit {
  rooms: Room[] = [];
  loading = false;
  showRoomModal = false;
  editingRoom: Room | null = null;
  deletingId: string | null = null;
  form: any = this.emptyForm();

  modalities = MODALITIES;
  doctors = DOCTORS;

  constructor(private svc: DashboardService) {}
  ngOnInit(): void { this.loadRooms(); }

  async loadRooms(): Promise<void> {
    this.loading = true;
    try { this.rooms = await this.svc.getRooms(); }
    finally { this.loading = false; }
  }

  emptyForm() { return { id: '', name: '', radiologist: '', modality: '', status: 'active' }; }

  openCreate(): void { this.editingRoom = null; this.form = this.emptyForm(); this.showRoomModal = true; }

  openEdit(room: Room): void {
    this.editingRoom = room;
    this.form = { id: room.id, name: room.name, radiologist: room.radiologist, modality: room.modality, status: room.status };
    this.showRoomModal = true;
  }

  saveRoom(): void {
    if (!this.form.name.trim()) { alert('Please enter a room name.'); return; }
    if (this.editingRoom) {
      this.rooms = this.rooms.map(r => r.id === this.editingRoom!.id ? { ...r, ...this.form } : r);
    } else {
      if (this.rooms.some(r => r.id.toLowerCase() === this.form.id.toLowerCase())) {
        alert('Room ID already exists.'); return;
      }
      this.rooms = [...this.rooms, { ...this.form, approvalStatus: 'Available', blockReason: '' }];
    }
    this.showRoomModal = false;
  }

  confirmDelete(): void {
    if (this.deletingId) {
      this.rooms = this.rooms.filter(r => r.id !== this.deletingId);
      this.deletingId = null;
    }
  }

  get deletingRoom(): Room | undefined { return this.rooms.find(r => r.id === this.deletingId); }

  changeRadiologist(room: Room, name: string): void {
    this.rooms = this.rooms.map(r => r.id === room.id ? { ...r, radiologist: name } : r);
  }
}
