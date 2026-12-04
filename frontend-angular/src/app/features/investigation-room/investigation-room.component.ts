import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { TokenService } from '../../core/services/token.service';
import { ConsultationService } from '../../core/services/consultation.service';
import {
  calculateRoomWaitTimes,
  getPriorityRank,
  DEFAULT_TURNOVER_MINUTES,
  BIO_BREAK_DURATION_MINUTES,
  BIO_BREAK_DURATION_SECONDS,
} from '../../core/utils/wait-calculation.util';
import { resolveApiUrl } from '../../core/services/api-url.helper';
import { environment } from '../../../environments/environment';
import { CurrentPatientComponent } from './components/current-patient/current-patient.component';
import { UpcomingQueueComponent } from './components/upcoming-queue/upcoming-queue.component';
import { BreakModalComponent } from './components/break-modal/break-modal.component';
import patientsData from '../../../assets/data/patients.json';
import modalitiesData from '../../../assets/data/modalities.json';

const mockProtocolsList: Array<{ id: string; name: string }> = (modalitiesData?.modalities || []).flatMap(
  (m: any) => m.protocols || []
);

function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function getTodayLocalDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether Supabase is configured with active credentials.
 * If pointing to placeholder endpoints, returns false to bypass failing network calls.
 */
function isSupabaseConfigured(): boolean {
  const url = environment.supabaseUrl || '';
  const key = environment.supabaseKey || '';
  return !url.includes('placeholder') && !key.includes('placeholder') && url.startsWith('http');
}

/**
 * Timeout wrapper for remote asynchronous requests to ensure the UI
 * never stalls when network resolution is slow or offline.
 */
function withTimeout<T>(promise: any, timeoutMs: number = 1500, fallbackValue: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs)),
  ]).catch(() => fallbackValue);
}

const DEV_DATABASE_USERS = [
  { id: 1, employee_id: 'EMP-001', name: 'Dr. S. Karthikeyan', role: 'Radiologist', active: true },
  { id: 10, employee_id: 'EMP-010', name: 'Pradeep', role: 'Radiologist', active: true },
  { id: 37, employee_id: 'EMP-037', name: 'Dr. L. Meenakshi', role: 'HOD', active: true },
  { id: 38, employee_id: 'EMP-038', name: 'System Admin', role: 'Admin', active: true },
];

function resolveDoctorDbId(userObj: any, staffList: any[]): number | null {
  if (!userObj) return null;

  const candidateUsers = [
    ...(staffList || []),
    ...DEV_DATABASE_USERS.filter((devU) => !(staffList || []).some((u) => Number(u.id) === Number(devU.id))),
  ];

  if (userObj.employee_id) {
    const match = candidateUsers.find(
      (u) => u.employee_id && String(u.employee_id).toLowerCase() === String(userObj.employee_id).toLowerCase()
    );
    if (match) return match.id;
  }

  if (userObj.email) {
    const match = candidateUsers.find(
      (u) => u.email && u.email.toLowerCase() === userObj.email.toLowerCase()
    );
    if (match) return match.id;
  }

  if (userObj.id && !isNaN(Number(userObj.id))) {
    const match = candidateUsers.find((u) => Number(u.id) === Number(userObj.id));
    if (match) return match.id;
  }

  const nameToMatch = (userObj.name || userObj.doctorName || '').trim().toLowerCase();
  if (nameToMatch) {
    const cleanName = (n: string) => (n || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const targetClean = cleanName(nameToMatch);
    const match = candidateUsers.find((u) => cleanName(u.name) === targetClean);
    if (match) return match.id;
  }

  const docIdStr = String(userObj.doctorId || userObj.userId || '');
  const numMatch = docIdStr.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    const match = candidateUsers.find((u) => Number(u.id) === num);
    if (match) return match.id;
  }

  return userObj.id ? Number(userObj.id) : 1;
}

@Component({
  selector: 'app-investigation-room',
  standalone: true,
  imports: [
    CommonModule,
    CurrentPatientComponent,
    UpcomingQueueComponent,
    BreakModalComponent
  ],
  templateUrl: './investigation-room.component.html',
  styleUrls: ['./investigation-room.component.css']
})
export class InvestigationRoomComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);
  private supabase = inject(SupabaseService);
  private tokenService = inject(TokenService);
  private consultationService = inject(ConsultationService);

  loggedInUser: any = null;
  assignedRoom: any = null;
  assignedMachine: any = null;
  isLoading: boolean = true;
  loadError: string | null = null;

  notification: string | null = null;
  showBreakModal: boolean = false;
  isOnBioBreak: boolean = false;
  isBioBreakCompleted: boolean = false;
  bioBreakSecondsLeft: number = BIO_BREAK_DURATION_SECONDS;
  bioBreakStartedAt: string | null = null;
  resolvedDoctorDbId: number | null = null;
  discussionRequests: any[] = [];

  // Active Discussion Phase 2
  activeDiscussion: any = null;
  isEndingDiscussion: boolean = false;

  tokens: any[] = [];
  selectedTokenId: any = null;
  isMutating: boolean = false;
  isEndingBioBreak: boolean = false;
  tokenBreakAdjustments: Map<string, number> = new Map();

  private authSub?: Subscription;
  private bioBreakTimer: any = null;
  private tokenPollTimer: any = null;
  private toastTimer: any = null;
  private activeDiscussionPollTimer: any = null;

  ngOnInit(): void {
    this.authSub = this.authService.currentUser$.subscribe((user: any) => {
      this.loggedInUser = user;
      if (user) {
        this.fetchRoomAssignment();
      } else {
        this.isLoading = false;
        this.assignedRoom = null;
        this.assignedMachine = null;
        this.cdr.markForCheck();
      }
    });

    this.tokenPollTimer = setInterval(() => {
      if (this.assignedRoom?.id) {
        this.fetchRoomTokens();
      }
    }, 4000);
    
    // Start active discussion polling
    this.startActiveDiscussionPolling();
  }

  ngOnDestroy(): void {
    if (this.authSub) this.authSub.unsubscribe();
    if (this.bioBreakTimer) clearInterval(this.bioBreakTimer);
    if (this.tokenPollTimer) clearInterval(this.tokenPollTimer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.activeDiscussionPollTimer) clearInterval(this.activeDiscussionPollTimer);
  }

  toast(msg: string): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.notification = msg;
    this.cdr.markForCheck();
    this.toastTimer = setTimeout(() => {
      this.notification = null;
      this.cdr.markForCheck();
    }, 4000);
  }

  /**
   * Handles clicking the "Check Assignment" or "Retry" button.
   * Explicitly stops event propagation and prevents navigation to guarantee
   * the user remains on /investigation-room and does not redirect to /radiology-dashboard.
   */
  onCheckAssignment(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    void this.fetchRoomAssignment();
  }

  async fetchRoomAssignment(): Promise<void> {
    if (!this.loggedInUser) {
      this.isLoading = false;
      this.assignedRoom = null;
      this.assignedMachine = null;
      this.cdr.detectChanges();
      return;
    }

    this.isLoading = true;
    this.loadError = null;
    this.cdr.detectChanges();

    try {
      let resolvedAssignment: { room: any; machine: any } | null = null;

      // 1. When Supabase is configured, query remote room assignment with strict timeout
      if (isSupabaseConfigured()) {
        try {
          const client = this.supabase.client;
          const staffPromise = client
            .rpc('get_active_staff')
            .then((r: any) => (!r.error && r.data ? r.data : []));

          const staffList = await withTimeout<any[]>(staffPromise, 1500, []);
          const doctorDbId = resolveDoctorDbId(this.loggedInUser, staffList);
          this.resolvedDoctorDbId = doctorDbId;

          if (doctorDbId) {
            const assignPromise = client
              .rpc('get_room_assignments')
              .then((r: any) => (!r.error && Array.isArray(r.data) ? r.data : []));

            const assignments = await withTimeout<any[]>(assignPromise, 1500, []);
            const assignment = assignments.find((a: any) => Number(a.radiologist_id) === Number(doctorDbId));

            if (assignment && assignment.room_id) {
              const detailsPromise = Promise.all([
                client.from('rooms').select('*').eq('id', assignment.room_id).maybeSingle(),
                client.from('machines').select('*').eq('room', assignment.room_id).maybeSingle(),
              ]).then(([roomRes, machRes]: [any, any]) => ({
                room: roomRes?.data || null,
                machine: machRes?.data || null,
              }));

              const details = await withTimeout(detailsPromise, 1500, { room: null, machine: null });
              if (details.room) {
                resolvedAssignment = {
                  room: details.room,
                  machine: details.machine || this.createDefaultMachineForRoom(details.room),
                };
              }
            }
          }
        } catch (supaErr) {
          console.warn('[InvestigationRoom] Supabase assignment error, using local fallback:', supaErr);
        }
      }

      // 2. If Supabase is unconfigured or returned no assignment, resolve from mock database
      if (!resolvedAssignment) {
        resolvedAssignment = this.resolveMockRoomAssignment(this.loggedInUser);
      }

      if (resolvedAssignment) {
        this.assignedRoom = resolvedAssignment.room;
        this.assignedMachine = resolvedAssignment.machine;

        // Restore active break from local storage (handles browser refresh / component recreation)
        this.restoreLocalBioBreak(this.assignedRoom?.id);

        if (this.resolvedDoctorDbId && isSupabaseConfigured()) {
          await withTimeout(this.checkActiveBioBreak(this.resolvedDoctorDbId), 800, undefined);
          await withTimeout(this.fetchDoctorDiscussionState(this.resolvedDoctorDbId), 800, undefined);
        }

        await this.fetchRoomTokens();
      } else {
        // Legitimate state: Radiologist has NO assigned room
        this.assignedRoom = null;
        this.assignedMachine = null;
        this.tokens = [];
      }
    } catch (err: any) {
      console.error('[InvestigationRoom] Room assignment loading error:', err);
      this.loadError = err.message || 'An error occurred loading room assignment.';
      this.assignedRoom = null;
      this.assignedMachine = null;
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  private resolveMockRoomAssignment(user: any): { room: any; machine: any } | null {
    const allRooms = this.tokenService.getAllRooms();
    const allMachines = this.tokenService.getAllMachines();

    // Priority 1: User session directly defines assignedRoom (id or name)
    if (user.assignedRoom) {
      const room = allRooms.find(
        (r) => r.id === user.assignedRoom || r.name?.toLowerCase() === String(user.assignedRoom).toLowerCase()
      );
      if (room) {
        const machine = allMachines.find((m) => m.room === room.id) || this.createDefaultMachineForRoom(room);
        return { room, machine };
      }
    }

    // Priority 2: Room lists this radiologist's name
    const docName = (user.name || user.doctorName || '').trim().toLowerCase();
    if (docName) {
      const matched = allRooms.find(
        (r) => r.radiologist && (r.radiologist.toLowerCase().includes(docName) || docName.includes(r.radiologist.toLowerCase()))
      );
      if (matched) {
        const machine = allMachines.find((m) => m.room === matched.id) || this.createDefaultMachineForRoom(matched);
        return { room: matched, machine };
      }
    }

    // Priority 3: Room assigned by doctor ID / radiologist_id
    if (user.id) {
      const matched = allRooms.find(
        (r) => (r as any).radiologist_id && Number((r as any).radiologist_id) === Number(user.id)
      );
      if (matched) {
        const machine = allMachines.find((m) => m.room === matched.id) || this.createDefaultMachineForRoom(matched);
        return { room: matched, machine };
      }
    }

    return null;
  }

  private createDefaultMachineForRoom(room: any): any {
    return {
      id: `MCH-${room.id.replace(/^room-/, '').toUpperCase()}`,
      name: `${room.name} Workstation`,
      modality: room.modality,
      room: room.id,
      status: 'active',
    };
  }

  async checkActiveBioBreak(doctorDbId: number): Promise<void> {
    try {
      const { data: activeBreak } = await this.supabase.client.rpc('get_active_doctor_bio_break', {
        p_doctor_id: doctorDbId,
      });

      if (activeBreak && activeBreak.started_at) {
        const startMs = new Date(activeBreak.started_at).getTime();
        const endMs = startMs + BIO_BREAK_DURATION_SECONDS * 1000;
        const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));

        this.isOnBioBreak = true;
        this.bioBreakStartedAt = activeBreak.started_at;
        this.bioBreakSecondsLeft = remaining;

        if (remaining > 0) {
          this.isBioBreakCompleted = false;
          this.startBioBreakTicker();
        } else {
          this.isBioBreakCompleted = true;
          this.bioBreakSecondsLeft = 0;
          if (this.bioBreakTimer) {
            clearInterval(this.bioBreakTimer);
            this.bioBreakTimer = null;
          }
        }
        this.saveLocalBioBreak();
      }
      this.cdr.markForCheck();
    } catch (err) {}
  }

  async fetchDoctorDiscussionState(doctorDbId: number): Promise<void> {
    try {
      const { data, error } = await this.supabase.client.rpc('get_doctor_discussion_requests', {
        p_doctor_id: doctorDbId,
      });
      if (!error && Array.isArray(data)) {
        this.discussionRequests = data;
        this.cdr.markForCheck();
      }
    } catch (err) {}
  }

  async fetchRoomTokens(): Promise<void> {
    if (!this.assignedRoom?.id) {
      this.tokens = [];
      this.cdr.markForCheck();
      return;
    }

    try {
      let data: any[] | null = null;
      if (isSupabaseConfigured()) {
        const currentDate = getTodayLocalDateString();
        const tokensPromise = this.supabase.client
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
            patients ( id, name, uhid ),
            protocols ( id, name ),
            modalities ( id, name )
          `)
          .eq('room_id', this.assignedRoom.id)
          .eq('sequence_date', currentDate)
          .in('status', ['waiting', 'called', 'active'])
          .then((r: any) => (!r.error && r.data ? r.data : null));

        data = await withTimeout<any[] | null>(tokensPromise, 1200, null);
      }

      // CRITICAL FIX: Only update tokens if we got valid data
      // Do NOT clear tokens on API timeout or empty response - preserve current state
      if (data && data.length > 0) {
        this.tokens = data;
      } else if (!data && (!isSupabaseConfigured() || this.tokens.length === 0)) {
        // Only fall back to TokenService if Supabase is not configured OR we have no tokens at all
        // This prevents clearing a valid current patient when API times out
        const allToks = this.tokenService.getAllTokens();
        const filtered = allToks.filter(
          (t) =>
            (t.room_id === this.assignedRoom.id || t.roomId === this.assignedRoom.id) &&
            ['waiting', 'called', 'active'].includes(t.status)
        );
        
        // Only replace if fallback has data
        if (filtered.length > 0) {
          this.tokens = filtered;
        }
        // If fallback is also empty, keep existing tokens (preserves current patient)
      }
      // If data is empty array from API (not null/timeout), it means queue is genuinely empty
      // In this case, we should clear tokens
      else if (Array.isArray(data) && data.length === 0 && this.tokens.every(t => t.status !== 'active' && t.status !== 'called')) {
        // Only clear if no active or called patients (safe to clear waiting queue)
        this.tokens = [];
      }
      
      // Fetch persistent break adjustments from database
      await this.fetchTokenBreakAdjustments();
    } catch (err) {
      // On error, do NOT clear existing tokens - preserve current patient state
      console.warn('[InvestigationRoom] Error fetching tokens, preserving current state:', err);
      
      // Only try fallback if we have no tokens at all
      if (this.tokens.length === 0) {
        const allToks = this.tokenService.getAllTokens();
        const filtered = allToks.filter(
          (t) =>
            (t.room_id === this.assignedRoom.id || t.roomId === this.assignedRoom.id) &&
            ['waiting', 'called', 'active'].includes(t.status)
        );
        if (filtered.length > 0) {
          this.tokens = filtered;
        }
      }
    } finally {
      this.cdr.markForCheck();
    }
  }

  async fetchTokenBreakAdjustments(): Promise<void> {
    if (!this.assignedRoom?.id) {
      this.tokenBreakAdjustments.clear();
      return;
    }
    
    try {
      const apiUrl = resolveApiUrl();
      if (apiUrl) {
        const response = await fetch(`${apiUrl}/rooms/${this.assignedRoom.id}/break-adjustments`);
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            this.tokenBreakAdjustments = new Map(Object.entries(result.data));
          }
        }
      }
    } catch (err) {
      console.warn('[InvestigationRoom] Failed to fetch break adjustments:', err);
    }
  }

  get currentToken(): any {
    if (!this.assignedRoom) return null;
    const active = this.tokens.find((t) => t.status === 'active');
    if (active) return active;
    const called = this.tokens.find((t) => t.status === 'called');
    if (called) return called;
    return null;
  }

  get currentPatient(): any {
    if (!this.currentToken || !this.assignedRoom) return null;

    let patient = Array.isArray(this.currentToken.patients) ? this.currentToken.patients[0] : (this.currentToken.patients || this.currentToken.patient);
    if (!patient) {
      const pId = this.currentToken.patient_id ?? this.currentToken.patientId;
      patient = (patientsData as any[]).find((p) => p.id === pId);
    }

    let protocol = Array.isArray(this.currentToken.protocols) ? this.currentToken.protocols[0] : (this.currentToken.protocols || this.currentToken.protocol);
    if (!protocol) {
      const prId = this.currentToken.protocol_id ?? this.currentToken.protocolId;
      protocol = mockProtocolsList.find((pr) => pr.id === prId);
    }

    const room = this.assignedRoom;
    const machine = this.assignedMachine;

    const formatTime = (timeStr?: string) => {
      if (!timeStr) return '--:--';
      try {
        const d = new Date(timeStr);
        if (isNaN(d.getTime())) return timeStr;
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch (e) {
        return timeStr;
      }
    };

    return {
      id: this.currentToken.patient_id,
      token: this.currentToken.token_number || this.currentToken.tokenNumber,
      name: patient?.name || 'Unknown Patient',
      uhid: patient?.uhid || 'UHID-2024-XXX',
      room: room.name,
      machine: machine?.name || `${room.name} Workstation`,
      protocol: protocol?.name || 'Scan Protocol',
      status: this.currentToken.status === 'active' ? 'Active' : 'Called',
      timeStarted: formatTime(this.currentToken.time_started || this.currentToken.timeStarted),
      estimatedDuration: this.currentToken.estimated_duration ? `${this.currentToken.estimated_duration} min` : '30 min',
    };
  }

  get queueData(): any[] {
    if (!this.assignedRoom) return [];

    const upcoming = this.tokens.filter(
      (t) => t.status === 'waiting' || t.status === 'called'
    );

    // Don't use room.OnBreak anymore, persistent adjustments come from database
    const waitMap = calculateRoomWaitTimes(this.tokens, Date.now(), DEFAULT_TURNOVER_MINUTES, 0);
    const sorted = [...upcoming].sort((a, b) => {
      if (a.status === 'called' && b.status !== 'called') return -1;
      if (b.status === 'called' && a.status !== 'called') return 1;

      const pa = getPriorityRank(a.priority);
      const pb = getPriorityRank(b.priority);
      if (pa !== pb) return pa - pb;

      const timeA = a.queue_entered_at
        ? new Date(a.queue_entered_at).getTime()
        : (a.created_at ? new Date(a.created_at).getTime() : 0);
      const timeB = b.queue_entered_at
        ? new Date(b.queue_entered_at).getTime()
        : (b.created_at ? new Date(b.created_at).getTime() : 0);

      return timeA - timeB;
    });

    return sorted.map((token, index) => {
      let patient = Array.isArray(token.patients) ? token.patients[0] : (token.patients || token.patient);
      if (!patient) {
        const pId = token.patient_id ?? token.patientId;
        patient = (patientsData as any[]).find((p) => p.id === pId);
      }

      let protocol = Array.isArray(token.protocols) ? token.protocols[0] : (token.protocols || token.protocol);
      if (!protocol) {
        const prId = token.protocol_id ?? token.protocolId;
        protocol = mockProtocolsList.find((pr) => pr.id === prId);
      }

      let waitInfo = waitMap.get(token.id);
      
      // Apply persistent break adjustment from database
      const adjustment = this.tokenBreakAdjustments.get(token.id) || 0;
      if (adjustment > 0 && waitInfo) {
        const adjustedMinutes = waitInfo.waitMinutes + adjustment;
        waitInfo = {
          ...waitInfo,
          waitMinutes: adjustedMinutes,
          wait: adjustedMinutes === 0 ? 'Next' : `~${adjustedMinutes} min`
        };
      }

      return {
        id: token.id,
        position: index + 1,
        token: token.token_number || token.tokenNumber,
        patient: patient?.name || 'Unknown Patient',
        protocol: protocol?.name || 'Scan Protocol',
        estimatedWait: waitInfo?.wait || (index === 0 ? 'Next' : '~15 min'),
        priority: token.priority || 'P3',
        status: capitalize(token.status),
      };
    });
  }

  get hasWaitingPatients(): boolean {
    return this.tokens.some((t) => t.status === 'waiting');
  }

  get buttonDisabled(): { call: boolean; start: boolean; complete: boolean; noShow: boolean } {
    if (this.isMutating) {
      return { call: true, start: true, complete: true, noShow: true };
    }

    // CRITICAL: During Bio Break, Call Patient MUST remain enabled if waiting patients exist
    // Scan actions (start, complete, noShow) are disabled during break
    if (this.isOnBioBreak) {
      return { call: !this.hasWaitingPatients, start: true, complete: true, noShow: true };
    }

    if (!this.currentToken) {
      return { call: !this.hasWaitingPatients, start: true, complete: true, noShow: true };
    }

    if (this.currentToken.status === 'called') {
      return { call: true, start: false, complete: true, noShow: false };
    }

    if (this.currentToken.status === 'active') {
      return { call: true, start: true, complete: false, noShow: true };
    }

    return { call: !this.hasWaitingPatients, start: true, complete: true, noShow: true };
  }

  get hasPendingOutgoingDiscussion(): boolean {
    if (!this.resolvedDoctorDbId || !Array.isArray(this.discussionRequests)) return false;
    return this.discussionRequests.some(
      (req) => Number(req.fromDoctorId) === Number(this.resolvedDoctorDbId) && req.status === 'pending'
    );
  }

  get hasActiveDiscussion(): boolean {
    if (!this.resolvedDoctorDbId || !Array.isArray(this.discussionRequests)) return false;
    return this.discussionRequests.some(
      (req) =>
        (Number(req.fromDoctorId) === Number(this.resolvedDoctorDbId) ||
          Number(req.toDoctorId) === Number(this.resolvedDoctorDbId)) &&
        (req.status === 'accepted' || req.status === 'in_consultation')
    );
  }

  get expertDiscussionDisabled(): boolean {
    return this.hasPendingOutgoingDiscussion || this.hasActiveDiscussion;
  }

  get expertDiscussionDisabledReason(): string {
    if (this.hasPendingOutgoingDiscussion) {
      return "Expert Discussion request pending. Please wait for specialist's response.";
    }
    if (this.hasActiveDiscussion) {
      return "You are currently in an Expert Discussion.";
    }
    return '';
  }

  private getStorageKey(roomId?: string): string {
    const id = roomId || this.assignedRoom?.id || 'default';
    return `rms_doctor_bio_break_${id}`;
  }

  private saveLocalBioBreak(): void {
    if (typeof window === 'undefined') return;
    try {
      if (this.isOnBioBreak && this.bioBreakStartedAt) {
        const state = {
          roomId: this.assignedRoom?.id,
          startedAt: this.bioBreakStartedAt,
          isCompleted: this.isBioBreakCompleted,
        };
        localStorage.setItem(this.getStorageKey(), JSON.stringify(state));
      } else {
        localStorage.removeItem(this.getStorageKey());
      }
    } catch (e) {}
  }

  private restoreLocalBioBreak(roomId?: string): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const raw = localStorage.getItem(this.getStorageKey(roomId));
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.startedAt) {
        const startMs = new Date(parsed.startedAt).getTime();
        const endMs = startMs + BIO_BREAK_DURATION_SECONDS * 1000;
        const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));

        this.isOnBioBreak = true;
        this.bioBreakStartedAt = parsed.startedAt;
        this.bioBreakSecondsLeft = remaining;

        if (remaining > 0) {
          this.isBioBreakCompleted = false;
          this.startBioBreakTicker();
        } else {
          this.isBioBreakCompleted = true;
          this.bioBreakSecondsLeft = 0;
          if (this.bioBreakTimer) {
            clearInterval(this.bioBreakTimer);
            this.bioBreakTimer = null;
          }
        }
        this.cdr.markForCheck();
        return true;
      }
    } catch (e) {}
    return false;
  }

  private async clearCompletedBioBreak(): Promise<void> {
    // Guard: Prevent duplicate break-end calls
    if (this.isEndingBioBreak) {
      return;
    }
    
    this.isEndingBioBreak = true;
    let apiSuccess = false;
    
    try {
      // Try .NET API first (authoritative mechanism)
      if (this.assignedRoom?.id) {
        const apiUrl = resolveApiUrl();
        if (apiUrl) {
          try {
            const response = await fetch(`${apiUrl}/rooms/bio-break/end?roomId=${this.assignedRoom.id}`, { 
              method: 'POST' 
            });
            apiSuccess = response.ok;
          } catch (e) {
            console.warn('[InvestigationRoom] .NET API break-end failed:', e);
          }
        }
      }

      // Try Supabase RPC as fallback (if .NET API failed)
      if (!apiSuccess && this.resolvedDoctorDbId && isSupabaseConfigured()) {
        try {
          const { error } = await withTimeout<any>(
            this.supabase.client.rpc('end_doctor_bio_break', {
              p_doctor_id: this.resolvedDoctorDbId,
            }),
            1000,
            { error: new Error('timeout') }
          );
          apiSuccess = !error;
        } catch (e) {
          console.warn('[InvestigationRoom] Supabase RPC break-end failed:', e);
        }
      }

      // Only clear frontend state if backend succeeded
      if (apiSuccess) {
        if (this.bioBreakTimer) {
          clearInterval(this.bioBreakTimer);
          this.bioBreakTimer = null;
        }
        
        this.isOnBioBreak = false;
        this.isBioBreakCompleted = false;
        this.bioBreakStartedAt = null;
        this.bioBreakSecondsLeft = BIO_BREAK_DURATION_SECONDS;
        this.saveLocalBioBreak();
        this.cdr.markForCheck();
      } else {
        this.toast('Failed to end break. Please try again or contact support.');
      }
    } finally {
      this.isEndingBioBreak = false;
    }
  }

  private startBioBreakTicker(): void {
    if (this.bioBreakTimer) {
      clearInterval(this.bioBreakTimer);
      this.bioBreakTimer = null;
    }

    this.bioBreakTimer = setInterval(() => {
      if (!this.bioBreakStartedAt) return;
      const startMs = new Date(this.bioBreakStartedAt).getTime();
      const endMs = startMs + BIO_BREAK_DURATION_SECONDS * 1000;
      const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));

      if (remaining <= 0) {
        clearInterval(this.bioBreakTimer);
        this.bioBreakTimer = null;
        this.bioBreakSecondsLeft = 0;
        this.isBioBreakCompleted = true;
        this.saveLocalBioBreak();
        this.toast('Bio break countdown completed. Room remains reserved until next patient is called.');
      } else {
        this.bioBreakSecondsLeft = remaining;
      }
      this.cdr.markForCheck();
    }, 1000);
  }

  async handleCallPatient(): Promise<void> {
    if (!this.assignedRoom?.id) return;

    // Guard: Prevent duplicate operations
    if (this.isMutating || this.isEndingBioBreak) {
      return;
    }

    // End bio break immediately if active (allow calling patient during break)
    if (this.isOnBioBreak) {
      await this.clearCompletedBioBreak();
      // After clearing break, refresh tokens to get latest state
      await this.fetchRoomTokens();
    }

    // Guard: Prevent calling if there's a genuinely active scan
    // A scan is genuinely active only if status='active' AND time_started is set
    const activeToken = this.tokens.find((t) => 
      t.status === 'active' && (t.time_started || t.timeStarted)
    );
    if (activeToken) {
      this.toast('Cannot call patient: A scan is currently in progress.');
      return;
    }

    // If there's a token marked 'active' but without time_started, it's stale - reset it
    const staleActiveToken = this.tokens.find((t) => 
      t.status === 'active' && !(t.time_started || t.timeStarted)
    );
    if (staleActiveToken) {
      console.warn('[InvestigationRoom] Found stale active token, resetting:', staleActiveToken.id);
      // Reset via backend
      try {
        const apiUrl = resolveApiUrl();
        await fetch(`${apiUrl}/queue/reset-stale-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tokenId: staleActiveToken.id })
        });
        await this.fetchRoomTokens();
      } catch (e) {
        console.error('[InvestigationRoom] Failed to reset stale token:', e);
      }
    }

    const calledToken = this.tokens.find((t) => t.status === 'called');
    if (calledToken) {
      this.toast(`Patient ${calledToken.token_number || calledToken.tokenNumber} is already called.`);
      return;
    }

    let targetToken = null;
    if (this.selectedTokenId) {
      targetToken = this.tokens.find(
        (t) => t.id === this.selectedTokenId && t.status === 'waiting'
      );
    }

    if (!targetToken) {
      const waitingTokens = this.tokens.filter((t) => t.status === 'waiting');
      if (waitingTokens.length === 0) {
        this.toast('No waiting patients available in queue.');
        return;
      }

      const sortedWaiting = [...waitingTokens].sort((a, b) => {
        const pa = getPriorityRank(a.priority);
        const pb = getPriorityRank(b.priority);
        if (pa !== pb) return pa - pb;
        const timeA = new Date(a.queue_entered_at || a.created_at || 0).getTime();
        const timeB = new Date(b.queue_entered_at || b.created_at || 0).getTime();
        return timeA - timeB;
      });

      targetToken = sortedWaiting[0];
    }

    if (!targetToken) return;

    try {
      this.isMutating = true;
      let remoteSuccess = false;

      if (isSupabaseConfigured()) {
        const { error } = await withTimeout<any>(
          this.supabase.client.rpc('call_radiology_patient', {
            p_token_id: targetToken.id,
          }),
          1500,
          { error: new Error('timeout') }
        );
        remoteSuccess = !error;
      }

      if (!remoteSuccess) {
        this.tokenService.callPatient(targetToken.id, this.assignedRoom?.id || 'room-xray201');
      }

      this.selectedTokenId = null;
      await this.fetchRoomTokens();
      const patName = targetToken.patients?.name || targetToken.token_number || targetToken.tokenNumber;
      this.toast(`Patient ${patName} called.`);
    } catch (err: any) {
      this.tokenService.callPatient(targetToken.id, this.assignedRoom?.id || 'room-xray201');
      await this.fetchRoomTokens();
      this.toast('Patient called.');
    } finally {
      this.isMutating = false;
      this.cdr.markForCheck();
    }
  }

  async handleStartScan(): Promise<void> {
    if (!this.currentToken || this.currentToken.status !== 'called') return;

    try {
      this.isMutating = true;
      let remoteSuccess = false;

      if (isSupabaseConfigured()) {
        const { error } = await withTimeout<any>(
          this.supabase.client.rpc('start_radiology_scan', {
            p_token_id: this.currentToken.id,
          }),
          1500,
          { error: new Error('timeout') }
        );
        remoteSuccess = !error;
      }

      if (!remoteSuccess) {
        this.tokenService.startScan(this.currentToken.id);
      }

      await this.fetchRoomTokens();
      this.toast(`Scan started for ${this.currentPatient?.name || this.currentToken.token_number || this.currentToken.tokenNumber}.`);
    } catch (err) {
      this.tokenService.startScan(this.currentToken.id);
      await this.fetchRoomTokens();
      this.toast('Scan started.');
    } finally {
      this.isMutating = false;
      this.cdr.markForCheck();
    }
  }

  async handleCompleteScan(): Promise<void> {
    if (!this.currentToken || this.currentToken.status !== 'active') return;

    try {
      this.isMutating = true;
      let remoteSuccess = false;

      if (isSupabaseConfigured()) {
        const { error } = await withTimeout<any>(
          this.supabase.client.rpc('complete_radiology_scan', {
            p_token_id: this.currentToken.id,
          }),
          1500,
          { error: new Error('timeout') }
        );
        remoteSuccess = !error;
      }

      if (!remoteSuccess) {
        this.tokenService.completeScan(this.currentToken.id);
      }

      await this.fetchRoomTokens();
      this.toast('Scan completed successfully.');
    } catch (err) {
      this.tokenService.completeScan(this.currentToken.id);
      await this.fetchRoomTokens();
      this.toast('Scan completed.');
    } finally {
      this.isMutating = false;
      this.cdr.markForCheck();
    }
  }

  async handleNoShow(): Promise<void> {
    if (!this.currentToken || this.currentToken.status !== 'called') return;

    try {
      this.isMutating = true;
      let remoteSuccess = false;

      if (isSupabaseConfigured()) {
        const { error } = await withTimeout<any>(
          this.supabase.client.rpc('no_show_radiology_patient', {
            p_token_id: this.currentToken.id,
          }),
          1500,
          { error: new Error('timeout') }
        );
        remoteSuccess = !error;
      }

      if (!remoteSuccess) {
        this.tokenService.markNoShow(this.currentToken.id);
      }

      await this.fetchRoomTokens();
      this.toast('Token marked as No Show.');
    } catch (err) {
      this.tokenService.markNoShow(this.currentToken.id);
      await this.fetchRoomTokens();
      this.toast('Token marked as No Show.');
    } finally {
      this.isMutating = false;
      this.cdr.markForCheck();
    }
  }

  async handleStartBioBreak(): Promise<void> {
    if (!this.assignedRoom) return;

    const activeToken = this.tokens.find((t) => t.status === 'active');
    const activeTokenId = activeToken ? activeToken.id : null;
    const startedAt = new Date().toISOString();

    try {
      if (this.resolvedDoctorDbId && isSupabaseConfigured()) {
        const result = await withTimeout<any>(
          this.supabase.client.rpc('start_doctor_bio_break', {
            p_doctor_id: this.resolvedDoctorDbId,
            p_room_id: this.assignedRoom.id,
            p_token_id: activeTokenId,
          }),
          1500,
          { data: null }
        );

        this.bioBreakStartedAt = result?.data?.break?.started_at || startedAt;
      } else {
        this.bioBreakStartedAt = startedAt;
      }

      // Also notify backend API to update room.OnBreak
      try {
        const apiUrl = resolveApiUrl();
        if (apiUrl && this.assignedRoom?.id) {
          fetch(`${apiUrl}/rooms/bio-break/start`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: this.assignedRoom.id,
              doctorName: this.loggedInUser?.name || 'Radiologist',
              breakMinutes: BIO_BREAK_DURATION_MINUTES,
            }),
          }).catch(() => {});
        }
      } catch (e) {}

      this.isOnBioBreak = true;
      this.isBioBreakCompleted = false;
      this.bioBreakSecondsLeft = BIO_BREAK_DURATION_SECONDS;
      this.saveLocalBioBreak();
      this.startBioBreakTicker();
      this.toast('Bio break started (15-minute countdown).');
    } catch (err) {
      this.isOnBioBreak = true;
      this.isBioBreakCompleted = false;
      this.bioBreakStartedAt = startedAt;
      this.bioBreakSecondsLeft = BIO_BREAK_DURATION_SECONDS;
      this.saveLocalBioBreak();
      this.startBioBreakTicker();
      this.toast('Bio break started (15-minute countdown).');
    } finally {
      this.cdr.markForCheck();
    }
  }

  async handleEndBioBreak(): Promise<void> {
    if (this.isOnBioBreak && this.bioBreakSecondsLeft > 0) {
      this.toast('Bio break cannot be terminated early. Please wait for the 15-minute duration to finish.');
      return;
    }
    await this.clearCompletedBioBreak();
    this.toast('Bio break ended. Welcome back to active scanning.');
    this.cdr.markForCheck();
  }

  // ===== ACTIVE DISCUSSION PHASE 2 METHODS =====

  async checkActiveDiscussion(): Promise<void> {
    if (!this.resolvedDoctorDbId) return;

    try {
      const response = await this.consultationService.getActiveDiscussion();
      
      if (response.hasActiveDiscussion && response.activeDiscussion) {
        this.activeDiscussion = response.activeDiscussion;
      } else {
        this.activeDiscussion = null;
      }
      
      this.cdr.markForCheck();
    } catch (error) {
      console.error('Error checking active discussion:', error);
    }
  }

  startActiveDiscussionPolling(): void {
    // Initial check
    this.checkActiveDiscussion();
    
    // Poll every 60 seconds
    this.activeDiscussionPollTimer = setInterval(() => {
      this.checkActiveDiscussion();
    }, 60000);
  }

  async endDiscussion(): Promise<void> {
    if (!this.activeDiscussion) return;

    if (this.isEndingDiscussion) return;

    try {
      this.isEndingDiscussion = true;
      
      const result = await this.consultationService.endDiscussion(this.activeDiscussion.requestId);
      
      if (result.success) {
        this.activeDiscussion = null;
        this.toast('Discussion ended successfully');
      } else {
        this.toast(result.message || 'Failed to end discussion');
      }
    } catch (error: any) {
      console.error('Error ending discussion:', error);
      this.toast(error.message || 'Failed to end discussion');
    } finally {
      this.isEndingDiscussion = false;
      this.cdr.markForCheck();
    }
  }

  getRoleDisplayName(role: string): string {
    switch (role) {
      case 'consulting_doctor':
        return 'Consulting';
      case 'requesting_doctor':
        return 'Requested discussion';
      case 'duty_cover_person':
        return 'Covering duties';
      default:
        return role;
    }
  }

  canEndDiscussion(): boolean {
    if (!this.activeDiscussion) return false;
    // Consulting doctor and duty-cover person can end
    return this.activeDiscussion.role === 'consulting_doctor' || this.activeDiscussion.role === 'duty_cover_person';
  }
}
