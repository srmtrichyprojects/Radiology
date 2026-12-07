import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Token, Room, Machine } from '../models';
import { environment } from '../../../environments/environment';
import { resolveApiUrl } from './api-url.helper';

import tokensRaw from '../../../assets/data/tokens.json';
import roomsData from '../../../assets/data/rooms.json';
import machinesData from '../../../assets/data/machines.json';

@Injectable({
  providedIn: 'root',
})
export class TokenService {
  private _tokens: Token[] = (tokensRaw as unknown as Token[]).map((t) => ({ ...t }));
  private _rooms: Room[] = (roomsData as unknown as Room[]).map((r) => ({ ...r }));
  private _machines: Machine[] = (machinesData as unknown as Machine[]).map((m) => ({ ...m }));

  private tokensSubject = new BehaviorSubject<Token[]>(this._tokens);
  private roomsSubject = new BehaviorSubject<Room[]>(this._rooms);
  private machinesSubject = new BehaviorSubject<Machine[]>(this._machines);

  public tokens$: Observable<Token[]> = this.tokensSubject.asObservable();
  public rooms$: Observable<Room[]> = this.roomsSubject.asObservable();
  public machines$: Observable<Machine[]> = this.machinesSubject.asObservable();

  constructor() {
    this.initFromBackend();
  }

  public async initFromBackend(): Promise<void> {
    if (typeof window === 'undefined') return;
    const apiUrl = resolveApiUrl();
    if (!apiUrl) return;

    try {
      const token = localStorage.getItem('authToken');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const [tokensRes, roomsRes, machinesRes] = await Promise.allSettled([
        fetch(`${apiUrl}/tokens`, { headers }),
        fetch(`${apiUrl}/rooms`, { headers }),
        fetch(`${apiUrl}/machines`, { headers }),
      ]);

      if (tokensRes.status === 'fulfilled' && tokensRes.value.ok) {
        const body = await tokensRes.value.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          this._tokens = body.data;
        }
      }

      if (roomsRes.status === 'fulfilled' && roomsRes.value.ok) {
        const body = await roomsRes.value.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          this._rooms = body.data;
        }
      }

      if (machinesRes.status === 'fulfilled' && machinesRes.value.ok) {
        const body = await machinesRes.value.json();
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          this._machines = body.data;
        }
      }

      this.emitChange();
    } catch (err) {
      console.warn('Could not sync tokens/rooms with backend API, using local seed data:', err);
    }
  }

  private async postApi(endpoint: string, body: any): Promise<void> {
    if (typeof window === 'undefined') return;
    const apiUrl = resolveApiUrl();
    if (!apiUrl) return;

    try {
      const token = localStorage.getItem('authToken');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    } catch (e) {
      console.warn(`Failed to sync ${endpoint} with backend API:`, e);
    }
  }

  private emitChange(): void {
    this.tokensSubject.next([...this._tokens]);
    this.roomsSubject.next([...this._rooms]);
    this.machinesSubject.next([...this._machines]);
  }

  public getAllTokens(): Token[] {
    return [...this._tokens];
  }

  public getAllRooms(): Room[] {
    return [...this._rooms];
  }

  public getAllMachines(): Machine[] {
    return [...this._machines];
  }

  public getRooms(): Observable<Room[]> {
    return this.rooms$;
  }

  public getTokens(): Observable<Token[]> {
    return this.tokens$;
  }

  public getTokenById(id: string | number): Token | undefined {
    return this._tokens.find((t) => String(t.id) === String(id));
  }

  public getTokenByTokenNumber(tokenNumber: string): Token | undefined {
    return this._tokens.find(
      (t) => (t.tokenNumber || '').toLowerCase() === tokenNumber.toLowerCase()
    );
  }

  public getTokensByRoom(roomId: string): Token[] {
    return this._tokens.filter((t) => String(t.roomId || t.room_id) === String(roomId));
  }

  public getActiveTokenForRoom(roomId: string): Token | undefined {
    return this._tokens.find(
      (t) => String(t.roomId || t.room_id) === String(roomId) && t.status === 'active'
    );
  }

  public getCalledTokenForRoom(roomId: string): Token | undefined {
    return this._tokens.find(
      (t) => String(t.roomId || t.room_id) === String(roomId) && t.status === 'called'
    );
  }

  public getUpcomingQueueForRoom(roomId: string): Token[] {
    const priorityWeight: Record<string, number> = { P1: 1, P2: 2, P3: 3, P4: 4 };
    return this._tokens
      .filter(
        (t) =>
          String(t.roomId || t.room_id) === String(roomId) &&
          (t.status === 'waiting' || t.status === 'pending')
      )
      .sort((a, b) => {
        const weightA = priorityWeight[a.priority] || 5;
        const weightB = priorityWeight[b.priority] || 5;
        if (weightA !== weightB) return weightA - weightB;
        return (a.tokenNumber || '').localeCompare(b.tokenNumber || '');
      });
  }

  public callPatient(tokenId: string | number, roomId: string): Token[] {
    this._tokens = this._tokens.map((t) => {
      if (
        String(t.roomId || t.room_id) === String(roomId) &&
        t.status === 'called' &&
        String(t.id) !== String(tokenId)
      ) {
        return { ...t, status: 'waiting' };
      }
      return t;
    });

    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, status: 'called' } : t
    );

    this.postApi('/queue/call', { tokenId: String(tokenId), roomId });
    this.emitChange();
    return [...this._tokens];
  }

  public startScan(tokenId: string | number): Token[] {
    const token = this._tokens.find((t) => String(t.id) === String(tokenId));
    if (!token || token.status !== 'called') return [...this._tokens];

    const now = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, status: 'active', timeStarted: now } : t
    );

    this.postApi('/queue/start-scan', { tokenId: String(tokenId) });
    this.emitChange();
    return [...this._tokens];
  }

  public completeScan(tokenId: string | number): Token[] {
    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, status: 'completed' } : t
    );
    this.postApi('/queue/complete-scan', { tokenId: String(tokenId) });
    this.emitChange();
    return [...this._tokens];
  }

  public markNoShow(tokenId: string | number): Token[] {
    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, status: 'no-show' } : t
    );
    this.postApi('/queue/no-show', { tokenId: String(tokenId) });
    this.emitChange();
    return [...this._tokens];
  }

  public emergencySwap(emergencyTokenId: string | number, roomId: string): Token[] {
    this._tokens = this._tokens.map((t) => {
      if (String(t.roomId || t.room_id) === String(roomId) && t.status === 'active') {
        return { ...t, status: 'waiting', timeStarted: '' };
      }
      return t;
    });

    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(emergencyTokenId)
        ? {
            ...t,
            roomId,
            room_id: roomId,
            priority: 'P1',
            status: 'called',
          }
        : t
    );

    this.postApi('/queue/emergency-swap', { emergencyTokenId: String(emergencyTokenId), roomId });
    this.emitChange();
    return [...this._tokens];
  }

  public startBioBreak(roomId: string): void {
    this._rooms = this._rooms.map((r) =>
      String(r.id) === String(roomId) ? { ...r, onBreak: true, status: 'maintenance' } : r
    );
    this.postApi('/rooms/bio-break/start', { roomId, doctorName: 'Doctor', breakMinutes: 15 });
    this.emitChange();
  }

  public endBioBreak(roomId: string): void {
    this._rooms = this._rooms.map((r) =>
      String(r.id) === String(roomId) ? { ...r, onBreak: false, status: 'available' } : r
    );
    this.postApi(`/rooms/bio-break/end?roomId=${encodeURIComponent(roomId)}`, {});
    this.emitChange();
  }

  public swapRoom(tokenId: string | number, newRoomId: string): Token[] {
    const newMachine = this._machines.find((m) => String(m.room) === String(newRoomId));
    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId)
        ? {
            ...t,
            roomId: newRoomId,
            room_id: newRoomId,
            machineId: newMachine ? newMachine.id : t.machineId,
            machine_id: newMachine ? newMachine.id : t.machine_id,
          }
        : t
    );
    this.postApi('/queue/swap-room', { tokenId: String(tokenId), newRoomId });
    this.emitChange();
    return [...this._tokens];
  }

  public async transferTokens(
    tokenIds: (string | number)[],
    destinationRoomId: string,
    reason?: string
  ): Promise<{ success: boolean; message?: string }> {
    if (!tokenIds || tokenIds.length === 0) {
      return { success: false, message: 'No patient selected for transfer.' };
    }
    if (!destinationRoomId) {
      return { success: false, message: 'Destination room is required.' };
    }

    const normalizedIds = tokenIds.map(String);
    const apiUrl = resolveApiUrl();

    if (!apiUrl) {
      return { success: false, message: 'API service URL could not be resolved.' };
    }

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(`${apiUrl}/queue/transfer`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tokenIds: normalizedIds,
          destinationRoomId: destinationRoomId,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const body = await res.json().catch(() => null);

      if (res.ok && body && (body.success === true || Array.isArray(body.data))) {
        if (Array.isArray(body.data)) {
          this._tokens = body.data;
        } else {
          await this.initFromBackend();
        }
        this.emitChange();
        return { success: true };
      } else {
        const errMsg = body?.message || body?.title || `Transfer failed with status ${res.status}`;
        console.error('Backend transfer failed:', errMsg);
        return { success: false, message: errMsg };
      }
    } catch (err: any) {
      const isAbort = err?.name === 'AbortError';
      const msg = isAbort
        ? 'Transfer request timed out. Please check backend connection and retry.'
        : (err?.message || 'Failed to connect to transfer service.');
      console.error('Error during transfer API call:', err);
      return { success: false, message: msg };
    }
  }


  public setPriority(tokenId: string | number, priority: 'P1' | 'P2' | 'P3' | 'P4'): Token[] {
    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, priority } : t
    );
    this.postApi('/queue/set-priority', { tokenId: String(tokenId), priority });
    this.emitChange();
    return [...this._tokens];
  }

  public updateToken(tokenId: string | number, updates: Partial<Token>): Token[] {
    this._tokens = this._tokens.map((t) =>
      String(t.id) === String(tokenId) ? { ...t, ...updates } : t
    );
    this.emitChange();
    return [...this._tokens];
  }

  public async generateToken(request: {
    uhid?: string;
    patientName: string;
    age?: number | null;
    gender?: string;
    mobile?: string;
    email?: string;
    modalityId: string;
    protocolId: string;
    priority: string;
    duration?: number;
    estimatedDuration?: string;
    scheduledDate?: string;
    clinicalNotes?: string;
    referringDoctor?: string;
    patientSource?: string;
    mobility?: string;
  }): Promise<Token | null> {
    const apiUrl = resolveApiUrl();
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const res = await fetch(`${apiUrl}/tokens/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify(request),
      });

      if (res.ok) {
        const body = await res.json();
        if (body.success && body.data) {
          const created: Token = body.data;
          this._tokens.unshift(created);
          this.emitChange();
          return created;
        }
      }
      
      // Backend returned non-200 response
      const errorText = await res.text().catch(() => 'Unknown error');
      console.error(`Backend /tokens/generate returned HTTP ${res.status}:`, errorText);
      throw new Error(`Token generation failed: HTTP ${res.status} - ${errorText}`);
    } catch (e: any) {
      console.error('Backend /tokens/generate failed:', e);
      // Re-throw error so caller can handle it (display error message to user)
      throw new Error(e.message || 'Failed to connect to token generation service. Please check backend connection.');
    }
  }

  public addToken(token: Token): Token {
    this._tokens.unshift(token);
    this.postApi('/tokens/generate', {
      uhid: token.patient?.uhid,
      patientName: token.patient?.name || '',
      age: token.patient?.age ? Number(token.patient.age) : null,
      gender: token.patient?.gender,
      mobile: token.patient?.mobile,
      email: token.patient?.email,
      modalityId: token.modality_id || token.modalityId || '',
      protocolId: token.protocol_id || token.protocolId || '',
      priority: token.priority,
      scheduledDate: token.scheduled_date,
    });
    this.emitChange();
    return token;
  }

  public processPendingToWaiting(): Token[] {
    this._tokens = this._tokens.map((t) => {
      if (t.status === 'pending') {
        return {
          ...t,
          status: 'waiting',
          priority: 'P2',
          estimatedWait: 'Priority',
        };
      }
      return t;
    });
    this.emitChange();
    return [...this._tokens];
  }

  public refreshTokens(): Token[] {
    this._tokens = (tokensRaw as unknown as Token[]).map((t) => ({ ...t }));
    this._rooms = (roomsData as unknown as Room[]).map((r) => ({ ...r }));
    this._machines = (machinesData as unknown as Machine[]).map((m) => ({ ...m }));
    this.emitChange();
    return [...this._tokens];
  }

  public reassignRoomDoctor(roomId: string, newDoctorId: string | number, newDoctorName: string): void {
    this._rooms = this._rooms.map((r) =>
      String(r.id) === String(roomId) ? { ...r, radiologist: newDoctorName } : r
    );

    this._machines = this._machines.map((m) =>
      String(m.room) === String(roomId) ? { ...m, doctor: newDoctorName } : m
    );

    this._tokens = this._tokens.map((t) =>
      String(t.roomId || t.room_id) === String(roomId)
        ? { ...t, doctorId: String(newDoctorId), doctor_id: String(newDoctorId) }
        : t
    );

    this.postApi('/rooms/reassign-doctor', {
      roomId,
      newDoctorId: String(newDoctorId),
      newDoctorName,
    });
    this.emitChange();
  }

  public setMachineLock(machineId: string, locked: boolean, reason?: string): void {
    this._machines = this._machines.map((m) =>
      String(m.id).toLowerCase() === String(machineId).toLowerCase()
        ? { ...m, status: locked ? 'locked' : 'operational', lockReason: reason || '', approvalStatus: undefined }
        : m
    );
    this.postApi(`/machines/set-lock?machineId=${encodeURIComponent(machineId)}`, {
      locked,
      reason: reason || '',
      requestedBy: 'Staff',
    });
    this.emitChange();
  }

  public setMachineApprovalStatus(machineId: string, approvalStatus: string | null): void {
    this._machines = this._machines.map((m) =>
      String(m.id).toLowerCase() === String(machineId).toLowerCase()
        ? { ...m, approvalStatus: approvalStatus || undefined }
        : m
    );
    this.emitChange();
  }

  public async refreshMachines(): Promise<Machine[]> {
    const apiUrl = resolveApiUrl();
    if (!apiUrl) return this._machines;
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${apiUrl}/machines`, { headers });
      if (res.ok) {
        const body = await res.json();
        if (body.success && Array.isArray(body.data)) {
          this._machines = body.data;
          this.emitChange();
        }
      }
    } catch (e) {
      console.warn('refreshMachines failed:', e);
    }
    return this._machines;
  }
}
