import { Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription, interval } from 'rxjs';
import { DisplayHeaderComponent } from './components/display-header/display-header.component';
import { RoomAnnouncementComponent } from './components/room-announcement/room-announcement.component';
import { DisplayFooterComponent } from './components/display-footer/display-footer.component';
import { SupabaseService, isSupabaseConfigured } from '../../core/services/supabase.service';
import { TokenService } from '../../core/services/token.service';
import {
  calculateRoomWaitTimes,
  DEFAULT_TURNOVER_MINUTES,
  BIO_BREAK_DURATION_MINUTES,
  getPriorityRank,
} from '../../core/utils/wait-calculation.util';

export interface DisplayRoomConfig {
  id: string;
  tabLabel: string;
  announcementName: string;
  modality: string;
}

export const DISPLAY_ROOMS: DisplayRoomConfig[] = [
  {
    id: 'room-ct301',
    tabLabel: 'CT Scan Room 1',
    announcementName: 'CT SCAN ROOM 1',
    modality: 'ct'
  },
  {
    id: 'room-mam501',
    tabLabel: 'Mammography Room 1',
    announcementName: 'MAMMOGRAPHY ROOM 1',
    modality: 'mammogram'
  },
  {
    id: 'room-mri401',
    tabLabel: 'MRI Room 1',
    announcementName: 'MRI ROOM 1',
    modality: 'mri'
  },
  {
    id: 'room-usg101',
    tabLabel: 'Ultrasound Room 1',
    announcementName: 'ULTRASOUND ROOM 1',
    modality: 'ultrasound'
  },
  {
    id: 'room-xray201',
    tabLabel: 'X-Ray Room 1',
    announcementName: 'X-RAY ROOM 1',
    modality: 'xray'
  }
];

const AUTO_ROTATE_INTERVAL_MS = 30000; // 30 seconds per room
const POLLING_INTERVAL_MS = 10000;

@Component({
  selector: 'app-waiting-display',
  standalone: true,
  imports: [
    CommonModule,
    DisplayHeaderComponent,
    RoomAnnouncementComponent,
    DisplayFooterComponent
  ],
  templateUrl: './waiting-display.component.html',
  styleUrls: ['./waiting-display.component.css']
})
export class WaitingDisplayComponent implements OnInit, OnDestroy {
  readonly displayRooms: DisplayRoomConfig[] = DISPLAY_ROOMS;

  tokens: any[] = [];
  rooms: any[] = [];
  isLoading: boolean = false;
  error: string | null = null;

  isAutoRotate: boolean = true;
  activeRoomIndex: number = 0;
  transitionKey: number = 0;
  currentTimeMs: number = Date.now();
  isFullScreen: boolean = false;

  private clockTimer: any = null;
  private pollTimer: any = null;
  private rotateSub?: Subscription;

  constructor(
    private supabase: SupabaseService,
    private tokenService: TokenService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    // Immediate fallback load so UI renders instantly without freeze
    this.loadFallbackData();
    this.fetchWaitingDisplayData();

    this.clockTimer = setInterval(() => {
      this.currentTimeMs = Date.now();
    }, 1000);

    this.pollTimer = setInterval(() => {
      this.fetchWaitingDisplayData();
    }, POLLING_INTERVAL_MS);

    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);

    // Start auto-rotate slideshow immediately on mount
    this.startAutoRotate();
  }

  ngOnDestroy(): void {
    if (this.clockTimer) clearInterval(this.clockTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.stopAutoRotate(false);

    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);
  }

  // --- Centralized Room Selection Function ---

  selectRoomByIndex(index: number, isManual: boolean = false): void {
    if (isManual) {
      this.stopAutoRotate(true);
      this.isAutoRotate = false;
    }

    const safeIndex = ((index % this.displayRooms.length) + this.displayRooms.length) % this.displayRooms.length;
    this.activeRoomIndex = safeIndex;
    this.transitionKey++;

    const roomLabel = this.displayRooms[safeIndex]?.tabLabel;
    console.log(`CURRENT ROOM: ${roomLabel}`);

    this.cdr.detectChanges();
  }

  // --- Auto Rotate Slideshow Methods ---

  selectAutoRotate(): void {
    this.startAutoRotate();
  }

  selectRoom(index: number): void {
    this.selectRoomByIndex(index, true);
  }

  startAutoRotate(): void {
    // Clear any previous timer before starting another
    this.stopAutoRotate(false);

    console.log('AUTO ROTATE STARTED');
    this.isAutoRotate = true;

    // Immediately select CT Scan Room 1 (index 0)
    this.selectRoomByIndex(0, false);

    // Automatically switch every 5 seconds
    this.rotateSub = interval(AUTO_ROTATE_INTERVAL_MS).subscribe(() => {
      const nextIndex = (this.activeRoomIndex + 1) % this.displayRooms.length;
      this.selectRoomByIndex(nextIndex, false);
    });
  }

  stopAutoRotate(log: boolean = true): void {
    if (this.rotateSub) {
      this.rotateSub.unsubscribe();
      this.rotateSub = undefined;
      if (log) {
        console.log('AUTO ROTATE STOPPED');
      }
    }
  }

  // --- Fullscreen Handling ---

  private onFullscreenChange = () => {
    const doc = document as any;
    const currentFsEl = doc.fullscreenElement || doc.webkitFullscreenElement || null;
    this.isFullScreen = Boolean(currentFsEl);
  };

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      const doc = document as any;
      const isNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (!isNativeFs && this.isFullScreen) {
        this.isFullScreen = false;
      }
    }
  }

  enterFullScreen(): void {
    this.isFullScreen = true;
    const el = document.documentElement as any;
    const requestMethod = el.requestFullscreen || el.webkitRequestFullscreen;
    if (requestMethod && !document.fullscreenElement) {
      try {
        const p = requestMethod.call(el);
        if (p && typeof p.then === 'function') {
          p.catch(() => {});
        }
      } catch (err) {}
    }
  }

  exitFullScreen(): void {
    this.isFullScreen = false;
    const doc = document as any;
    const isNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (isNativeFs) {
      const exitMethod = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exitMethod) {
        try {
          const p = exitMethod.call(doc);
          if (p && typeof p.then === 'function') {
            p.catch(() => {});
          }
        } catch (err) {}
      }
    }
  }

  // --- Data Fetching with Timeout & Fallback ---

  async fetchWaitingDisplayData(): Promise<void> {
    try {
      const client = this.supabase.client;
      const isPlaceholder = !client || !isSupabaseConfigured() || ((client as any)?.supabaseUrl?.includes('placeholder.supabase.co'));

      if (isPlaceholder) {
        this.loadFallbackData();
        return;
      }

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const todayDate = `${year}-${month}-${day}`;

      const fetchPromise = Promise.all([
        client.from('rooms').select('id, name, modality, status').order('name'),
        client
          .from('tokens')
          .select(`
            id,
            token_number,
            room_id,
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
              name,
              uhid
            )
          `)
          .eq('sequence_date', todayDate)
          .in('status', ['waiting', 'called', 'active'])
      ]);

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Timeout loading waiting display data')), 5000)
      );

      const [roomsRes, tokensRes] = (await Promise.race([fetchPromise, timeoutPromise])) as any[];

      if (roomsRes?.data && !roomsRes.error) {
        this.rooms = roomsRes.data;
      }

      if (tokensRes?.data && !tokensRes.error) {
        this.tokens = tokensRes.data;
      }
      this.cdr.markForCheck();
    } catch (err: any) {
      console.warn('Waiting display network fetch notice, using local data:', err);
      this.loadFallbackData();
    }
  }

  private loadFallbackData(): void {
    if (!this.rooms || this.rooms.length === 0) {
      this.rooms = this.tokenService.getAllRooms();
    }
    const allTokens = this.tokenService.getAllTokens();
    this.tokens = (allTokens || []).filter(t => ['waiting', 'called', 'active'].includes(t.status));
    this.cdr.markForCheck();
  }

  // --- Dynamic Room & Announcement Resolution ---

  get currentDisplayRoom(): DisplayRoomConfig {
    return this.displayRooms[this.activeRoomIndex] || this.displayRooms[0];
  }

  get currentRoom(): any {
    const cfg = this.currentDisplayRoom;
    const raw = this.rooms.find(
      r => r.id === cfg.id || (r.modality && r.modality.toLowerCase() === cfg.modality.toLowerCase())
    );
    return {
      ...(raw || {}),
      id: cfg.id,
      name: cfg.announcementName,
      tabLabel: cfg.tabLabel,
      modality: cfg.modality
    };
  }

  get roomTokens(): any[] {
    const cfg = this.currentDisplayRoom;
    const rawRoom = this.rooms.find(
      r => r.id === cfg.id || (r.modality && r.modality.toLowerCase() === cfg.modality.toLowerCase())
    );
    const targetRoomId = rawRoom ? rawRoom.id : cfg.id;

    return this.tokens.filter(t => {
      const rId = t.room_id || t.roomId;
      const mId = t.modality_id || t.modalityId;
      return rId === targetRoomId || rId === cfg.id || (mId && mId.toLowerCase() === cfg.modality.toLowerCase());
    });
  }

  get calledTokens(): any[] {
    return this.roomTokens
      .filter(t => t.status === 'called')
      .sort((a, b) => {
        const pa = getPriorityRank(a.priority);
        const pb = getPriorityRank(b.priority);
        if (pa !== pb) return pa - pb;
        const timeA = a.queue_entered_at ? new Date(a.queue_entered_at).getTime() : (a.created_at ? new Date(a.created_at).getTime() : 0);
        const timeB = b.queue_entered_at ? new Date(b.queue_entered_at).getTime() : (b.created_at ? new Date(b.created_at).getTime() : 0);
        return timeA - timeB;
      });
  }

  get activeTokens(): any[] {
    return this.roomTokens
      .filter(t => t.status === 'active')
      .sort((a, b) => {
        const pa = getPriorityRank(a.priority);
        const pb = getPriorityRank(b.priority);
        if (pa !== pb) return pa - pb;
        const timeA = a.time_started ? new Date(a.time_started).getTime() : (a.queue_entered_at ? new Date(a.queue_entered_at).getTime() : (a.created_at ? new Date(a.created_at).getTime() : 0));
        const timeB = b.time_started ? new Date(b.time_started).getTime() : (b.queue_entered_at ? new Date(b.queue_entered_at).getTime() : (b.created_at ? new Date(b.created_at).getTime() : 0));
        return timeA - timeB;
      });
  }

  get rawWaitingTokens(): any[] {
    return this.roomTokens.filter(t => t.status === 'waiting');
  }

  get sortedWaitingTokens(): any[] {
    return [...this.rawWaitingTokens].sort((a, b) => {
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
  }

  get activeToken(): any {
    if (this.calledTokens.length > 0) return this.calledTokens[0];
    if (this.activeTokens.length > 0) return this.activeTokens[0];
    return null;
  }

  get isWaitingOnly(): boolean {
    return !this.calledTokens.length && !this.activeTokens.length && this.sortedWaitingTokens.length > 0;
  }

  get roomWaitMap(): Map<any, any> {
    if (!this.roomTokens || this.roomTokens.length === 0) return new Map();
    const cfg = this.currentDisplayRoom;
    const rawRoom = this.rooms.find(
      r => r.id === cfg.id || (r.modality && r.modality.toLowerCase() === cfg.modality.toLowerCase())
    );
    const breakDelay = (rawRoom?.onBreak || (rawRoom as any)?.on_break) ? BIO_BREAK_DURATION_MINUTES : 0;
    return calculateRoomWaitTimes(this.roomTokens, this.currentTimeMs, DEFAULT_TURNOVER_MINUTES, breakDelay);
  }

  get upcomingTokens(): any[] {
    const waitMap = this.roomWaitMap;
    return this.sortedWaitingTokens.slice(0, 4).map((t) => {
      const waitInfo = waitMap.get(t.id);
      return {
        ...t,
        wait: waitInfo?.wait || '',
      };
    });
  }

  get nextFiveWaitingPatients(): any[] {
    return this.sortedWaitingTokens.slice(0, 5).map((t) => {
      // Extract patient name from various possible sources
      let patientName = 'Unknown Patient';
      if (t.patients) {
        // Supabase nested relation
        if (Array.isArray(t.patients) && t.patients.length > 0) {
          patientName = t.patients[0].name || patientName;
        } else if (t.patients.name) {
          patientName = t.patients.name;
        }
      } else if (t.patient_name) {
        patientName = t.patient_name;
      } else if (t.patientName) {
        patientName = t.patientName;
      }

      // Extract token number
      const tokenNumber = t.token_number || t.tokenNumber || 'N/A';
      
      // Extract protocol - try to get a readable protocol name
      let protocol = 'General Scan';
      if (t.protocol_id) {
        // Map protocol IDs to readable names based on common patterns
        const protocolId = t.protocol_id.toLowerCase();
        if (protocolId.includes('brain')) protocol = 'Brain Scan';
        else if (protocolId.includes('spine')) protocol = 'Spine Scan';
        else if (protocolId.includes('knee')) protocol = 'Knee Scan';
        else if (protocolId.includes('abdomen')) protocol = 'Abdomen Scan';
        else if (protocolId.includes('pelvis')) protocol = 'Pelvis Scan';
        else if (protocolId.includes('chest')) protocol = 'Chest Scan';
        else if (protocolId.includes('mri')) protocol = 'MRI Scan';
        else if (protocolId.includes('ct')) protocol = 'CT Scan';
        else if (protocolId.includes('xray') || protocolId.includes('x-ray')) protocol = 'X-Ray';
        else if (protocolId.includes('ultrasound') || protocolId.includes('usg')) protocol = 'Ultrasound';
        else if (protocolId.includes('mammo')) protocol = 'Mammography';
        else protocol = t.protocol_id;
      } else if (t.protocolId) {
        protocol = t.protocolId;
      }
      
      return {
        id: t.id,
        patientName,
        tokenNumber,
        protocol
      };
    });
  }
}