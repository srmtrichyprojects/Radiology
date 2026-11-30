import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QueueFiltersComponent } from './components/queue-filters/queue-filters.component';
import { QueueTableComponent, QueueRow } from './components/queue-table/queue-table.component';
import { QueueTransferModalComponent } from './components/queue-transfer-modal/queue-transfer-modal.component';
import { ChangePriorityModalComponent, PrioritySavePayload } from './components/change-priority-modal/change-priority-modal.component';
import { SupabaseService, isSupabaseConfigured } from '../../core/services/supabase.service';
import { TokenService } from '../../core/services/token.service';
import {
  calculateQueueWaitTimes,
  sortOperationalQueueRows,
  DEFAULT_TURNOVER_MINUTES,
  PRIORITY_RANK,
  STATUS_RANK,
  getPriorityRank,
  getReadableRoomName,
} from '../../core/utils/wait-calculation.util';

function capitalize(str: string): string {
  if (!str) return '';
  if (str === 'no-show') return 'No Show';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

@Component({
  selector: 'app-queue-control',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    QueueFiltersComponent,
    QueueTableComponent,
    QueueTransferModalComponent,
    ChangePriorityModalComponent
  ],
  templateUrl: './queue-control.component.html',
  styleUrls: ['./queue-control.component.css']
})
export class QueueControlComponent implements OnInit, OnDestroy {
  tokens: any[] = [];
  rooms: any[] = [];
  assignments: any[] = [];
  staff: any[] = [];
  loading: boolean = true;
  error: string | null = null;
  notification: string | null = null;

  selectedRoom: string = 'all';
  selectedStatus: string = 'all';
  selectedPriority: string = 'all';
  searchQuery: string = '';

  selectedIds: any[] = [];
  showTransferModal: boolean = false;
  transferLoading: boolean = false;
  transferError: string | null = null;
  selectedPatientForPrio: any = null;

  private manualOrderMap: Record<string, string[]> = {};

  currentTime: number = Date.now();
  private timer: any = null;
  private toastTimer: any = null;

  constructor(
    private supabase: SupabaseService,
    private tokenService: TokenService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadManualOrder();
    this.fetchQueueData();

    this.timer = setInterval(() => {
      this.currentTime = Date.now();
    }, 10000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private getStorageKey(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `rms_queue_manual_order_${year}-${month}-${day}`;
  }

  private loadManualOrder() {
    try {
      const data = localStorage.getItem(this.getStorageKey());
      if (data) {
        this.manualOrderMap = JSON.parse(data);
      }
    } catch (e) {
      console.warn('Could not load manual order from localStorage', e);
    }
  }

  private saveManualOrder() {
    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(this.manualOrderMap));
    } catch (e) {
      console.warn('Could not save manual order to localStorage', e);
    }
  }

  showToast(msg: string) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.notification = msg;
    this.toastTimer = setTimeout(() => {
      this.notification = null;
    }, 4000);
  }

  async fetchQueueData(): Promise<void> {
    try {
      this.loading = true;
      this.error = null;

      const client = this.supabase.client;
      const isPlaceholder = !client || !isSupabaseConfigured() || ((client as any)?.supabaseUrl?.includes('placeholder.supabase.co'));

      if (isPlaceholder) {
        await this.tokenService.initFromBackend();
        this.loadFallbackData();
        return;
      }

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const currentDate = `${year}-${month}-${day}`;

      const fetchPromise = Promise.all([
        client.from('rooms').select('id, name, modality, status').order('name'),
        client
          .from('tokens')
          .select(`
            id,
            token_number,
            patient_id,
            room_id,
            machine_id,
            modality_id,
            protocol_id,
            priority,
            status,
            sequence_date,
            time_started,
            estimated_duration,
            created_at,
            queue_entered_at,
            patients (
              id,
              name,
              uhid
            ),
            rooms (
              id,
              name
            ),
            protocols (
              id,
              name
            )
          `)
          .eq('sequence_date', currentDate)
          .in('status', ['waiting', 'called', 'active', 'no-show']),
        client.rpc('get_room_assignments'),
        client.rpc('get_active_staff')
      ]);

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Network timeout loading queue data')), 6000)
      );

      const [roomsRes, tokensRes, assignmentsRes, staffRes] = (await Promise.race([
        fetchPromise,
        timeoutPromise
      ])) as any[];

      const rawRooms = (roomsRes?.data && !roomsRes.error) ? roomsRes.data : this.tokenService.getAllRooms();
      this.rooms = (rawRooms || []).filter((r: any) => {
        const id = (r?.id || '').toLowerCase();
        const mod = (r?.modality || '').toLowerCase();
        return id !== 'room-dop601' && id !== 'dop601' && mod !== 'doppler';
      });

      if (tokensRes?.data && !tokensRes.error) {
        this.tokens = (tokensRes.data || []).filter((t: any) => {
          if (t.status === 'scheduled') return false;
          const targetDate = t.scheduled_date || t.sequence_date;
          if (targetDate && targetDate > currentDate) return false;
          return true;
        });
      } else {
        this.tokens = this.tokenService.getAllTokens().filter(t => t.status !== 'scheduled' && t.status !== 'completed');
      }

      if (assignmentsRes?.data && !assignmentsRes.error) {
        this.assignments = assignmentsRes.data;
      }

      if (staffRes?.data && !staffRes.error) {
        this.staff = staffRes.data;
      }

      this.currentTime = Date.now();
    } catch (err: any) {
      console.warn('Queue Control fetch notice, using fallback data:', err);
      await this.tokenService.initFromBackend();
      this.loadFallbackData();
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  private loadFallbackData() {
    const rawFallbackRooms = this.tokenService.getAllRooms();
    this.rooms = (rawFallbackRooms || []).filter((r: any) => {
      const id = (r?.id || '').toLowerCase();
      const mod = (r?.modality || '').toLowerCase();
      return id !== 'room-dop601' && id !== 'dop601' && mod !== 'doppler';
    });
    const allTokens = this.tokenService.getAllTokens();
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const currentDate = `${year}-${month}-${day}`;

    this.tokens = allTokens.filter((t: any) => {
      if (t.status === 'scheduled') return false;
      const targetDate = t.scheduled_date || t.scheduledDate || t.sequence_date || t.sequenceDate;
      if (targetDate && targetDate > currentDate) return false;
      return true;
    });

    this.assignments = this.rooms.map(r => ({
      room_id: r.id,
      radiologistName: r.radiologist || 'Unassigned',
      doctor_name: r.radiologist || 'Unassigned',
    }));
  }

  get roomsWithLoad(): any[] {
    const loadMap: Record<string, number> = {};
    this.tokens.forEach((t) => {
      if (t.status === 'waiting' || t.status === 'called') {
        const rId = t.room_id || t.roomId;
        if (rId) {
          loadMap[rId] = (loadMap[rId] || 0) + 1;
        }
      }
    });

    return this.rooms.map((r) => ({
      ...r,
      queueLoad: loadMap[r.id] || 0
    }));
  }

  get assignmentsByRoom(): Record<string, any> {
    const userMap = new Map<number, any>();
    this.staff.forEach((u) => {
      userMap.set(Number(u.id), u);
    });

    const map: Record<string, any> = {};
    this.assignments.forEach((a) => {
      if (a.room_id) {
        const directName = a.radiologist_name || a.radiologistName || a.doctor_name;
        const radiologistUser = a.radiologist_id ? userMap.get(Number(a.radiologist_id)) : null;

        map[a.room_id] = {
          ...a,
          radiologistName: directName || radiologistUser?.name || 'Unassigned',
        };
      }
    });
    return map;
  }

  get rows(): QueueRow[] {
    let filteredTokens = this.tokens;

    // Filter 1: Room
    if (this.selectedRoom !== 'all') {
      filteredTokens = filteredTokens.filter((t) => (t.room_id || t.roomId) === this.selectedRoom);
    }

    // Filter 2: Status
    if (this.selectedStatus !== 'all') {
      filteredTokens = filteredTokens.filter((t) => (t.status || '').toLowerCase() === this.selectedStatus.toLowerCase());
    }

    // Filter 3: Priority
    if (this.selectedPriority !== 'all') {
      filteredTokens = filteredTokens.filter((t) => (t.priority || '').toUpperCase() === this.selectedPriority.toUpperCase());
    }

    // Filter 4: Search
    if (this.searchQuery && this.searchQuery.trim()) {
      const q = this.searchQuery.trim().toLowerCase();
      filteredTokens = filteredTokens.filter((t) => {
        const pName = (t.patients?.name || t.patient_name || t.patientName || '').toLowerCase();
        const pToken = (t.token_number || t.tokenNumber || '').toLowerCase();
        const pUhid = (t.patients?.uhid || t.uhid || t.patientUhid || '').toLowerCase();
        return pName.includes(q) || pToken.includes(q) || pUhid.includes(q);
      });
    }

    const roomBreakMap: Record<string, boolean> = {};
    (this.rooms || []).forEach((r: any) => {
      if (r.onBreak || r.on_break) {
        if (r.id) roomBreakMap[r.id] = true;
      }
    });

    const waitMap = calculateQueueWaitTimes(this.tokens, this.currentTime, DEFAULT_TURNOVER_MINUTES, roomBreakMap);
    const assignmentsMap = this.assignmentsByRoom;

    const mapped: QueueRow[] = filteredTokens.map((t) => {
      const patientName = t.patients?.name || t.patient_name || t.patientName || 'Unknown';
      const patientUhid = t.patients?.uhid || t.uhid || t.patientUhid || (t.patient_id ? `PAT-${1000 + Number(t.patient_id)}` : '');
      const roomId = t.room_id || t.roomId;
      const rawRoomName = t.rooms?.name || t.room || (roomId ? roomId.replace(/^room-/, '').toUpperCase() : '-');
      const roomName = getReadableRoomName(rawRoomName || roomId);
      const protocolName = t.protocols?.name || t.protocol_name || t.protocol || t.protocol_id || 'Unknown';

      const assignment = roomId ? assignmentsMap[roomId] : null;
      const doctorName = assignment?.radiologistName || t.doctorName || t.doctor || 'Unassigned';
      const doctorId = assignment?.radiologist_id ?? t.doctorId ?? null;

      let queue: string;
      switch (t.status) {
        case 'active': queue = 'inprogress'; break;
        case 'called':
        case 'waiting': queue = 'waiting'; break;
        case 'no-show': queue = 'noshow'; break;
        case 'pending': queue = 'pending'; break;
        case 'completed': queue = 'completed'; break;
        default: queue = 'waiting';
      }

      let waitDisplay: string;
      let waitMinutes: number;
      let isOverrun = false;

      if (t.status === 'completed' || t.status === 'no-show') {
        waitDisplay = '—';
        waitMinutes = 99999;
        isOverrun = false;
      } else {
        const waitInfo = waitMap.get(t.id);
        if (waitInfo) {
          waitDisplay = waitInfo.wait;
          waitMinutes = waitInfo.waitMinutes;
          isOverrun = waitInfo.isOverrun;
        } else if (t.status === 'active') {
          waitDisplay = 'Active now';
          waitMinutes = -1;
          isOverrun = false;
        } else if (t.status === 'called') {
          waitDisplay = 'Next';
          waitMinutes = 0;
          isOverrun = false;
        } else {
          waitDisplay = '—';
          waitMinutes = 99999;
          isOverrun = false;
        }
      }

      return {
        id: t.id,
        tokenNumber: t.token_number || t.tokenNumber,
        patientId: t.patient_id || t.patientId,
        patientName,
        patientUhid,
        doctorName,
        doctorId,
        protocol: protocolName,
        room: roomName,
        roomId: roomId,
        status: t.status,
        statusDisplay: capitalize(t.status),
        queue,
        wait: waitDisplay,
        waitMinutes,
        isOverrun,
        priority: t.priority,
        queueEnteredAt: t.queue_entered_at || t.queueEnteredAt,
        createdAt: t.created_at || t.createdAt,
      };
    });

    const sorted = sortOperationalQueueRows(mapped);

    // Apply manual ordering for waiting patients within same room and priority
    sorted.sort((a, b) => {
      const statusRankA = STATUS_RANK[a.status] ?? 99;
      const statusRankB = STATUS_RANK[b.status] ?? 99;
      if (statusRankA !== statusRankB) return statusRankA - statusRankB;

      const pa = getPriorityRank(a.priority);
      const pb = getPriorityRank(b.priority);
      if (pa !== pb) return pa - pb;

      if ((a.status === 'waiting' || a.status === 'pending') && (b.status === 'waiting' || b.status === 'pending')) {
        if (a.roomId === b.roomId && a.priority === b.priority) {
          const key = `${a.roomId}:${a.priority}`;
          const order = this.manualOrderMap[key];
          if (order && order.length > 0) {
            const idxA = order.indexOf(String(a.id));
            const idxB = order.indexOf(String(b.id));
            if (idxA !== -1 && idxB !== -1) {
              return idxA - idxB;
            }
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
          }
        }
      }

      const timeA = a.queueEnteredAt
        ? new Date(a.queueEnteredAt).getTime()
        : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
      const timeB = b.queueEnteredAt
        ? new Date(b.queueEnteredAt).getTime()
        : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      if (timeA !== timeB) return timeA - timeB;
      return String(a.tokenNumber || a.id || '').localeCompare(String(b.tokenNumber || b.id || ''));
    });

    return sorted;
  }

  get selectedPatients(): QueueRow[] {
    return this.rows.filter(r => this.selectedIds.includes(r.id));
  }

  handleRoomChange(roomId: string) {
    this.selectedRoom = roomId;
  }

  handleStatusChange(status: string) {
    this.selectedStatus = status;
  }

  handlePriorityChange(priority: string) {
    this.selectedPriority = priority;
  }

  handleSearchChange(query: string) {
    this.searchQuery = query;
  }

  handleSelectIds(ids: any[]) {
    this.selectedIds = ids;
  }

  handleTransferClick() {
    this.transferError = null;
    this.transferLoading = false;
    this.showTransferModal = true;
    this.cdr.detectChanges();
  }

  handleMoveUp(row: QueueRow) {
    const key = `${row.roomId}:${row.priority}`;
    const group = this.rows.filter(
      r => r.roomId === row.roomId && r.priority === row.priority && (r.status === 'waiting' || r.status === 'pending')
    );
    const idx = group.findIndex(r => r.id === row.id);
    if (idx > 0) {
      const temp = group[idx];
      group[idx] = group[idx - 1];
      group[idx - 1] = temp;
      this.manualOrderMap[key] = group.map(r => String(r.id));
      this.saveManualOrder();
    }
  }

  handleMoveDown(row: QueueRow) {
    const key = `${row.roomId}:${row.priority}`;
    const group = this.rows.filter(
      r => r.roomId === row.roomId && r.priority === row.priority && (r.status === 'waiting' || r.status === 'pending')
    );
    const idx = group.findIndex(r => r.id === row.id);
    if (idx >= 0 && idx < group.length - 1) {
      const temp = group[idx];
      group[idx] = group[idx + 1];
      group[idx + 1] = temp;
      this.manualOrderMap[key] = group.map(r => String(r.id));
      this.saveManualOrder();
    }
  }

  async handleTransfer(transferPayload: string | { targetRoomId: string; reason?: string }) {
    const targetRoomId = typeof transferPayload === 'string' ? transferPayload : transferPayload.targetRoomId;
    const reason = typeof transferPayload === 'string' ? '' : (transferPayload.reason || '');

    if (!this.selectedIds || this.selectedIds.length === 0 || !targetRoomId) return;

    this.transferLoading = true;
    this.transferError = null;
    this.cdr.detectChanges();

    try {
      // 1. Call backend REST transfer endpoint via TokenService
      const result = await this.tokenService.transferTokens(this.selectedIds, targetRoomId, reason);
      if (!result.success) {
        throw new Error(result.message || 'Failed to transfer patient(s). Please try again.');
      }

      // 2. Safe non-blocking Supabase sync if active
      if (isSupabaseConfigured() && this.supabase.client) {
        Promise.race([
          this.supabase.client.from('tokens').update({ room_id: targetRoomId }).in('id', this.selectedIds),
          new Promise((_, reject) => setTimeout(() => reject('timeout'), 2000)),
        ]).catch(() => {});
      }

      const targetRoom = this.rooms.find((r) => r.id === targetRoomId);
      const targetName = getReadableRoomName(targetRoom?.name || targetRoomId);
      const count = this.selectedIds.length;

      // Close the modal immediately upon success
      this.showTransferModal = false;
      this.selectedIds = [];
      this.transferLoading = false;
      this.cdr.detectChanges();

      await this.fetchQueueData();

      this.showToast(`Transferred ${count} patient${count > 1 ? 's' : ''} to ${targetName} successfully.`);
      this.cdr.detectChanges();
    } catch (err: any) {
      console.error('Unexpected error during transfer:', err);
      const msg = err.message || 'Failed to transfer patient(s). Please try again.';
      this.transferError = msg;
      this.showToast(msg);
      this.cdr.detectChanges();
    } finally {
      this.transferLoading = false;
      this.cdr.detectChanges();
    }
  }

  handleOpenPriorityModal(row: QueueRow) {
    this.selectedPatientForPrio = row;
  }

  async handleSavePriority(payload: PrioritySavePayload) {
    const t = this.rows.find((x) => x.id === payload.tokenId);
    const patientName = t?.patientName || 'Patient';

    try {
      const { error: rpcErr } = await this.supabase.client.rpc('update_token_priority', {
        p_token_id: payload.tokenId,
        p_new_priority: payload.newPriority,
        p_reason: payload.reason,
        p_changed_by: 'Queue Control Staff',
        p_changed_by_role: 'Receptionist / Staff',
      });

      if (rpcErr) {
        console.warn('RPC update_token_priority notice, attempting direct update:', rpcErr);

        const { error: directErr } = await this.supabase.client
          .from('tokens')
          .update({ priority: payload.newPriority })
          .eq('id', payload.tokenId);

        if (directErr) {
          console.error('Direct token priority update error:', directErr);
          throw new Error(directErr.message || 'Failed to update priority in database.');
        }

        try {
          await this.supabase.client.from('audit_logs').insert({
            action: 'Priority Changed',
            target_type: 'token',
            target_id: String(payload.tokenId),
            performed_by: 'Queue Control Staff',
            performed_by_role: 'Staff',
            details: {
              token_number: t?.tokenNumber,
              room_id: t?.roomId,
              old_priority: t?.priority,
              new_priority: payload.newPriority,
              reason: payload.reason,
            },
          });
        } catch (auditErr) {
          console.warn('Audit log write notice:', auditErr);
        }
      }

      this.showToast(`Priority for ${patientName} updated to ${payload.newPriority} successfully.`);
      this.selectedPatientForPrio = null;
      await this.fetchQueueData();
    } catch (err: any) {
      console.error('Unexpected error updating priority:', err);
      this.showToast(err.message || 'Failed to update priority. Please try again.');
    }
  }
}
