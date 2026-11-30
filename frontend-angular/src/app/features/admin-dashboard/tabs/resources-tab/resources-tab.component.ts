import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { UserService } from '../../../../core/services/user.service';
import { TokenService } from '../../../../core/services/token.service';

const HOD_LOCK_REASONS = [
  'Machine Maintenance',
  'Calibration',
  'Cleaning',
  'Hardware Failure',
  'Electrical Issue',
  'Software Upgrade',
  'Other'
];

@Component({
  selector: 'app-resources-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './resources-tab.component.html',
  styleUrls: ['./resources-tab.component.css']
})
export class ResourcesTabComponent implements OnInit {
  @Input() role: 'Admin' | 'HOD' = 'Admin';
  @Input() loggedInUser: any = null;

  modalities: string[] = ['All', 'Ultrasound', 'CT', 'MRI', 'X-Ray', 'Mammogram'];
  filterModality: string = 'All';

  rooms: any[] = [];
  machines: any[] = [];
  assignments: any[] = [];
  staffList: any[] = [];
  loading: boolean = true;

  // Create Modal
  showCreate: boolean = false;
  createForm = {
    roomName: '',
    machineId: '',
    machineName: '',
    modality: 'ultrasound',
    status: 'active'
  };
  createErrors: Record<string, string> = {};

  // Edit Modal
  editData: any = null;
  editForm = {
    roomName: '',
    machineName: ''
  };

  // Assign Modal
  assignData: any = null;
  assignForm = {
    radiologistId: '',
    technicianId: '',
    pgStudent: '',
    intern: '',
    notes: ''
  };
  isSavingAssign: boolean = false;
  assignError: string | null = null;

  // Lock Modal
  lockingItem: any = null;
  lockReason: string = HOD_LOCK_REASONS[0];
  customReason: string = '';
  adminLockReason: string = '';
  adminLockError: string | null = null;
  readonly hodLockReasons = HOD_LOCK_REASONS;

  constructor(
    private supabase: SupabaseService,
    private userService: UserService,
    private tokenService: TokenService
  ) {}

  ngOnInit(): void {
    this.fetchData();
  }

  async fetchData(): Promise<void> {
    try {
      this.loading = true;
      const client = this.supabase.client;

      const [roomsRes, machinesRes, assignRes, staffRes] = await Promise.all([
        client.from('rooms').select('*').order('name'),
        client.from('machines').select('*').order('name'),
        client.rpc('get_room_assignments'),
        client.rpc('get_active_staff'),
      ]);

      const rawRooms = Array.isArray(roomsRes.data) && roomsRes.data.length > 0 ? roomsRes.data : this.tokenService.getAllRooms();
      this.rooms = (rawRooms || []).filter(r => (r.modality || '').toLowerCase() !== 'doppler' && (r.id || '').toLowerCase() !== 'room-dop601');

      const rawMachines = Array.isArray(machinesRes.data) && machinesRes.data.length > 0 ? machinesRes.data : this.tokenService.getAllMachines();
      this.machines = (rawMachines || []).filter(m => (m.modality || '').toLowerCase() !== 'doppler' && (m.id || '').toLowerCase() !== 'mch-dop-01');

      if (Array.isArray(assignRes.data)) {
        this.assignments = assignRes.data;
      }

      if (Array.isArray(staffRes.data) && staffRes.data.length > 0) {
        this.staffList = staffRes.data;
      } else {
        this.staffList = await this.userService.getStaffUsers();
      }
    } catch (err) {
      console.warn('Resources fetch fallback:', err);
      const rawRooms = this.tokenService.getAllRooms();
      this.rooms = (rawRooms || []).filter(r => (r.modality || '').toLowerCase() !== 'doppler' && (r.id || '').toLowerCase() !== 'room-dop601');
      const rawMachines = this.tokenService.getAllMachines();
      this.machines = (rawMachines || []).filter(m => (m.modality || '').toLowerCase() !== 'doppler' && (m.id || '').toLowerCase() !== 'mch-dop-01');
      this.staffList = await this.userService.getStaffUsers();
    } finally {
      this.loading = false;
    }
  }

  get displayMachines(): any[] {
    if (this.filterModality === 'All') return this.machines;
    return this.machines.filter(
      (m) => (m.modality || '').toLowerCase() === this.filterModality.toLowerCase()
    );
  }

  get radiologists(): any[] {
    return this.staffList.filter((s) => s.role === 'Radiologist' || s.role === 'HOD');
  }

  get technicians(): any[] {
    return this.staffList.filter((s) => s.role === 'Technician');
  }

  getRoom(roomId: string): any {
    return this.rooms.find((r) => r.id === roomId || r.name === roomId);
  }

  getRoomAssignment(roomId: string): any {
    return this.assignments.find((a) => a.room_id === roomId);
  }

  getAssignedDoctor(machine: any): string {
    const a = this.getRoomAssignment(machine.room);
    if (a?.radiologist_name) return a.radiologist_name;
    if (machine.doctor) return machine.doctor;
    const room = this.getRoom(machine.room);
    if (room?.doctor) return room.doctor;
    return 'Not Assigned';
  }

  getStatusBadgeClass(status?: string, approvalStatus?: string): string {
    if (approvalStatus === 'Pending Approval') return 'res-badge--pending';
    switch (status?.toLowerCase()) {
      case 'active': return 'res-badge--active';
      case 'locked': return 'res-badge--locked';
      case 'maintenance': return 'res-badge--maintenance';
      case 'available': return 'res-badge--available';
      default: return 'res-badge--default';
    }
  }

  getStatusText(status?: string, approvalStatus?: string): string {
    if (approvalStatus === 'Pending Approval') return 'Pending Lock';
    if (!status) return 'Available';
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  capitalize(str?: string): string {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // --- Create Resource ---
  openCreateModal(): void {
    this.createForm = {
      roomName: '',
      machineId: '',
      machineName: '',
      modality: 'ultrasound',
      status: 'active'
    };
    this.createErrors = {};
    this.showCreate = true;
  }

  async saveCreate(): Promise<void> {
    this.createErrors = {};
    const rName = this.createForm.roomName.trim();
    const mId = this.createForm.machineId.trim();
    const mName = this.createForm.machineName.trim();

    if (!rName) this.createErrors['roomName'] = 'Room name is required';
    if (!mId) this.createErrors['machineId'] = 'Machine ID is required';
    if (!mName) this.createErrors['machineName'] = 'Machine name is required';

    if (Object.keys(this.createErrors).length > 0) return;

    try {
      const client = this.supabase.client;
      // create room if not exists
      let existingRoom = this.rooms.find(r => r.name.toLowerCase() === rName.toLowerCase());
      let roomId = existingRoom ? existingRoom.id : null;

      if (!existingRoom) {
        roomId = 'room-' + Date.now();
        await client.from('rooms').insert({
          id: roomId,
          name: rName,
          modality: this.createForm.modality,
          status: 'available'
        });
      }

      await client.from('machines').insert({
        id: mId.toLowerCase(),
        name: mName,
        modality: this.createForm.modality,
        room: roomId || rName,
        status: this.createForm.status
      });

      this.showCreate = false;
      await this.fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to create resource.');
    }
  }

  // --- Edit Resource ---
  openEdit(machine: any): void {
    this.editData = machine;
    const room = this.getRoom(machine.room);
    this.editForm = {
      roomName: room?.name || machine.room || '',
      machineName: machine.name || ''
    };
  }

  async saveEdit(): Promise<void> {
    if (!this.editData) return;
    try {
      const client = this.supabase.client;
      await client.from('machines').update({
        name: this.editForm.machineName.trim()
      }).eq('id', this.editData.id);

      this.editData = null;
      await this.fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to update machine.');
    }
  }

  // --- Assign Staff ---
  openAssign(machine: any): void {
    this.assignData = machine;
    this.assignError = null;
    const room = this.getRoom(machine.room);
    const roomId = room?.id || machine.room;
    const current = this.getRoomAssignment(roomId);
    this.assignForm = {
      radiologistId: current?.radiologist_id ? String(current.radiologist_id) : '',
      technicianId: current?.technician_id ? String(current.technician_id) : '',
      pgStudent: current?.pg_student || '',
      intern: current?.intern || '',
      notes: current?.notes || '',
    };
  }

  async saveAssignment(): Promise<void> {
    if (!this.assignData) return;
    this.isSavingAssign = true;
    this.assignError = null;
    try {
      const room = this.getRoom(this.assignData.room);
      const roomId = room?.id || this.assignData.room;

      await this.supabase.client.rpc('assign_staff_to_room', {
        p_room_id: roomId,
        p_radiologist_id: this.assignForm.radiologistId ? Number(this.assignForm.radiologistId) : null,
        p_technician_id: this.assignForm.technicianId ? Number(this.assignForm.technicianId) : null,
      });

      const selectedDoc = this.staffList.find(s => Number(s.id) === Number(this.assignForm.radiologistId));
      if (selectedDoc) {
        this.tokenService.reassignRoomDoctor(
          roomId,
          Number(this.assignForm.radiologistId),
          selectedDoc.name
        );
      }

      this.assignData = null;
      await this.fetchData();
    } catch (err: any) {
      this.assignError = err.message || 'Failed to update assignment.';
    } finally {
      this.isSavingAssign = false;
    }
  }

  // --- Lock / Unlock ---
  handleOpenLock(machine: any, action: string): void {
    if (action === 'unlock') {
      this.unlockItem(machine);
    } else {
      this.lockingItem = machine;
      this.lockReason = HOD_LOCK_REASONS[0];
      this.customReason = '';
      this.adminLockReason = '';
      this.adminLockError = null;
    }
  }

  async confirmAdminLock(): Promise<void> {
    if (!this.lockingItem) return;
    this.adminLockError = null;
    const reason = this.adminLockReason.trim() || 'Scheduled Maintenance';
    try {
      await this.supabase.client.from('machines').update({
        status: 'locked',
        lock_reason: reason
      }).eq('id', this.lockingItem.id);

      this.tokenService.setMachineLock(this.lockingItem.id, true, reason);
      this.lockingItem = null;
      await this.fetchData();
    } catch (err: any) {
      this.adminLockError = err.message || 'Failed to lock machine.';
    }
  }

  async confirmHODLockRequest(): Promise<void> {
    if (!this.lockingItem) return;
    const finalReason = this.lockReason === 'Other' ? this.customReason.trim() : this.lockReason;
    if (!finalReason) {
      alert('Please enter a reason.');
      return;
    }

    try {
      await this.supabase.client.rpc('create_machine_lock_request', {
        p_target_type: 'machine',
        p_target_id: String(this.lockingItem.id),
        p_target_name: this.lockingItem.name,
        p_reason: finalReason,
        p_requested_by: this.loggedInUser?.name || 'Dr. L. Meenakshi',
      });

      this.lockingItem = null;
      await this.fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to submit lock request.');
    }
  }

  async unlockItem(machine: any): Promise<void> {
    try {
      if (this.role === 'Admin') {
        await this.supabase.client.from('machines').update({
          status: 'active',
          lock_reason: null
        }).eq('id', machine.id);

        this.tokenService.setMachineLock(machine.id, false);
      } else {
        await this.supabase.client.rpc('create_machine_lock_request', {
          p_target_type: 'machine',
          p_target_id: String(machine.id),
          p_target_name: machine.name,
          p_reason: 'Unlock Requested by HOD',
          p_requested_by: this.loggedInUser?.name || 'HOD User',
        });
      }
      await this.fetchData();
    } catch (err: any) {
      alert(err.message || 'Failed to unlock machine.');
    }
  }
}
