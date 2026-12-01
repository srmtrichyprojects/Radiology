import { Component, OnInit, OnDestroy, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { PatientNotFoundComponent } from './components/patient-not-found/patient-not-found.component';
import { resolveApiUrl } from '../../core/services/api-url.helper';

function formatTime(dateString?: string): string {
  if (!dateString) return '';
  try {
    return new Date(dateString).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).toLowerCase();
  } catch {
    return '';
  }
}

@Component({
  selector: 'app-patient-portal',
  standalone: true,
  imports: [CommonModule, PatientNotFoundComponent],
  templateUrl: './patient-portal.component.html',
  styleUrls: ['./patient-portal.component.css']
})
export class PatientPortalComponent implements OnInit, OnDestroy {
  currentToken: string = '';
  patient: any = null;
  loading: boolean = true;
  refreshing: boolean = false;
  error: string | null = null;
  notFound: boolean = false;
  lastUpdated: Date | null = null;

  private pollTimer: any = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    console.log('[Patient Portal] Initializing');
    
    // 1. Synchronously resolve token from route snapshot
    let token = this.route.snapshot.paramMap.get('token');
    
    if (!token) {
      token = this.route.snapshot.queryParamMap.get('token');
    }

    // 2. Fallback: Parse token directly from browser URL pathname (e.g. /patient/USG-001)
    if (!token && typeof window !== 'undefined' && window.location?.pathname) {
      const match = window.location.pathname.match(/\/patient\/([^\/?#]+)/i);
      if (match && match[1]) {
        token = decodeURIComponent(match[1]);
      }
    }

    if (token) {
      this.currentToken = token.trim();
      console.log('[Patient Portal] Token extracted, length:', this.currentToken.length);
      this.startTracking();
    } else {
      // If no token immediately present, subscribe for reactive route params
      this.route.paramMap.subscribe(params => {
        const pToken = params.get('token');
        if (pToken) {
          this.currentToken = pToken.trim();
          this.startTracking();
        } else {
          this.route.queryParamMap.subscribe(qParams => {
            const qToken = qParams.get('token');
            if (qToken) {
              this.currentToken = qToken.trim();
              this.startTracking();
            } else {
              this.loading = false;
              this.notFound = true;
              this.cdr.detectChanges();
            }
          });
        }
      });
    }

    // Watch for dynamic URL parameter changes
    this.route.paramMap.subscribe(params => {
      const pToken = params.get('token');
      if (pToken && pToken.trim() !== this.currentToken) {
        this.currentToken = pToken.trim();
        this.startTracking();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private startTracking(): void {
    if (!this.currentToken) {
      this.loading = false;
      this.notFound = true;
      this.cdr.detectChanges();
      return;
    }

    this.stopPolling();
    const cleanToken = this.currentToken.trim();
    this.fetchPatientData(cleanToken, false);
  }

  async fetchPatientData(tokenToFetch: string, isBackground: boolean = false): Promise<void> {
    if (!tokenToFetch || !tokenToFetch.trim()) {
      this.loading = false;
      this.notFound = true;
      this.patient = null;
      this.cdr.detectChanges();
      return;
    }

    if (!isBackground) {
      this.loading = true;
      this.error = null;
      this.notFound = false;
    }
    this.refreshing = true;
    this.cdr.detectChanges();

    const cleanToken = tokenToFetch.trim();
    const apiUrl = resolveApiUrl();

    // Log only hostname and endpoint path, not token value
    const apiHostname = apiUrl.includes('onrender.com') ? 'onrender.com' : apiUrl.includes('localhost') ? 'localhost' : 'unknown';
    console.log('[Patient Portal] API endpoint:', apiHostname, '/patient-portal/track');

    let raw: any = null;
    let fetchError: any = null;

    // 1. Primary Request via Angular HttpClient (integrates seamlessly with Zone.js and Change Detection)
    try {
      raw = await firstValueFrom(
        this.http.get<any>(`${apiUrl}/patient-portal/track/${encodeURIComponent(cleanToken)}`, {
          headers: { 'Accept': 'application/json' }
        })
      );
      console.log('[Patient Portal] Primary request: SUCCESS');
    } catch (err: any) {
      fetchError = err;
      console.error('[Patient Portal] Primary request: FAILED', {
        status: err?.status || 0,
        type: err?.name || 'Unknown',
        network: err?.status === 0 ? 'timeout or CORS' : 'HTTP error'
      });

      // If server returned 404, the token does not exist in PostgreSQL
      if (err?.status === 404) {
        this.stopPolling();
        this.loading = false;
        this.refreshing = false;
        this.notFound = true;
        this.patient = null;
        this.error = null;
        this.cdr.detectChanges();
        return;
      }

      // 2. Secondary fallback via same-origin dev server proxy /api
      try {
        raw = await firstValueFrom(
          this.http.get<any>(`/api/patient-portal/track/${encodeURIComponent(cleanToken)}`, {
            headers: { 'Accept': 'application/json' }
          })
        );
        console.log('[Patient Portal] Fallback request: SUCCESS');
      } catch (fallbackErr: any) {
        console.error('[Patient Portal] Fallback request: FAILED', {
          status: fallbackErr?.status || 0,
          type: fallbackErr?.name || 'Unknown'
        });
        
        if (fallbackErr?.status === 404) {
          console.log('[Patient Portal] Token not found (404)');
          this.stopPolling();
          this.loading = false;
          this.refreshing = false;
          this.notFound = true;
          this.patient = null;
          this.error = null;
          this.cdr.detectChanges();
          return;
        }
      }
    }

    // 3. Tertiary fallback via native fetch with 5-second AbortController timeout
    if (!raw && !fetchError?.status) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${apiUrl}/patient-portal/track/${encodeURIComponent(cleanToken)}`, {
          signal: controller.signal,
          headers: { 'Accept': 'application/json' },
        });
        clearTimeout(timeoutId);

        console.log('[Patient Portal] Tertiary fetch: status', res.status);
        
        if (res.ok) {
          raw = await res.json();
          console.log('[Patient Portal] Tertiary fetch: SUCCESS');
        } else if (res.status === 404) {
          console.log('[Patient Portal] Token not found (404)');
          this.stopPolling();
          this.loading = false;
          this.refreshing = false;
          this.notFound = true;
          this.patient = null;
          this.error = null;
          this.cdr.detectChanges();
          return;
        } else {
          console.error('[Patient Portal] Tertiary fetch: HTTP error', res.status);
        }
      } catch (nativeErr: any) {
        const errorType = nativeErr?.name === 'AbortError' ? 'timeout' : 'network failure';
        console.error('[Patient Portal] Tertiary fetch: FAILED', errorType);
      }
    }

    // 4. Safely unwrap data envelope
    const hasData = !!(raw && (raw.data || raw.tokenNumber || raw.tokenId));
    console.log('[Patient Portal] Response received:', hasData ? 'valid data structure' : 'invalid or empty');
    
    const d = (raw && raw.data) ? raw.data : raw;

    if (d && (d.tokenNumber || d.tokenId || d.token_number || d.patientName)) {
      console.log('[Patient Portal] Patient data validated, rendering view');
      const status = (d.status || 'waiting').toLowerCase();
      const formattedScheduledDate = d.scheduledDate || '';
      const createdTimeStr = d.createdAt ? formatTime(d.createdAt) : (d.createdTime || 'Today');
      const startedTimeStr = d.timeStarted || '';
      const rawRoom = d.roomName || 'Mammography Room 1';
      const cleanRoom = rawRoom.replace(/^Room\s+/i, '');
      const modalityName = (d.modality || 'M-MAM').toUpperCase();

      const notifications: any[] = [];
      if (status === 'scheduled') {
        notifications.push({
          id: 'evt-scheduled',
          time: 'Scheduled',
          message: `Your examination is scheduled for ${formattedScheduledDate || 'the selected date'}. Please check in at the reception desk on the day of your appointment to enter the queue.`,
        });
      } else if (status === 'called') {
        notifications.push({
          id: 'evt-called',
          time: 'Just now',
          message: `Your token has been called. Please proceed to Room ${cleanRoom}.`,
        });
      } else if (status === 'active') {
        notifications.push({
          id: 'evt-active',
          time: startedTimeStr || 'In progress',
          message: 'Your scan has started.',
        });
      } else if (status === 'completed') {
        notifications.push({
          id: 'evt-completed',
          time: 'Completed',
          message: 'Your scan is complete.',
        });
      } else if (status === 'no-show') {
        notifications.push({
          id: 'evt-noshow',
          time: 'Notice',
          message: 'Token marked as no show. Please contact the reception desk.',
        });
      }

      if (d.priority === 'P1') {
        notifications.push({
          id: 'evt-p1',
          time: createdTimeStr || 'Note',
          message: 'Priority examination flagged for expedited clinical review.',
        });
      }

      notifications.push({
        id: 'evt-registered',
        time: createdTimeStr || 'Today',
        message: `Token ${d.tokenNumber || cleanToken} generated for ${modalityName} scan in Room ${cleanRoom}.`,
      });

      const patientsAheadDisplay = (status === 'scheduled' || status === 'no-show')
        ? '—'
        : (d.patientsAhead != null ? d.patientsAhead : (d.queuePosition ? Math.max(0, d.queuePosition - 1) : 0));

      this.patient = {
        id: d.tokenId || d.tokenNumber || cleanToken,
        token: d.tokenNumber || cleanToken,
        name: d.patientName || 'Patient',
        uhid: d.uhid || 'UHID-0000',
        gender: d.gender || '',
        age: d.age != null ? String(d.age) : '',
        modality: modalityName,
        protocol: d.protocol || d.protocolName || 'Radiology Scan',
        room: cleanRoom,
        machine: d.machineName || `${cleanRoom} Scanner`,
        patientSource: d.patientSource || 'Outpatient (OP)',
        mobility: d.mobility || 'Ambulatory',
        status,
        scheduledDate: formattedScheduledDate,
        priority: d.priority || 'P3',
        estimatedWait: d.estimatedWait || '~15 mins',
        patientsAhead: patientsAheadDisplay,
        aheadCount: d.patientsAhead ?? 0,
        createdTime: createdTimeStr,
        startedTime: startedTimeStr,
        notifications,
      };

      this.lastUpdated = new Date();
      this.notFound = false;
      this.error = null;
      this.loading = false;
      this.refreshing = false;

      // Start 7-second live polling ONLY after the initial request succeeds
      if (!this.pollTimer) {
        this.pollTimer = setInterval(() => {
          this.fetchPatientData(cleanToken, true);
        }, 7000);
      }

      // Force Angular to update the view immediately
      this.cdr.detectChanges();
      return;
    }

    // 5. Handling Failure / Offline State
    console.error('[Patient Portal] All fetch attempts failed or returned invalid data structure');
    
    this.loading = false;
    this.refreshing = false;
    if (!this.patient) {
      this.error = 'Unable to connect to the patient tracking service. Please ensure your device is connected to the network and tap Retry.';
    }
    this.cdr.detectChanges();
  }

  handleTokenSelect(newToken: string): void {
    if (!newToken) return;
    const clean = newToken.trim();
    this.currentToken = clean;
    this.router.navigate(['/patient', clean]);
    this.startTracking();
  }

  get formattedUpdated(): string {
    if (!this.lastUpdated) return 'Updated just now';
    try {
      return `Updated ${this.lastUpdated.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).toLowerCase()}`;
    } catch {
      return 'Updated just now';
    }
  }
}
