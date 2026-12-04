import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { resolveApiUrl } from './api-url.helper';
import { Protocol } from '../models';

export interface AdminProtocolItem {
  id: string | number;
  name: string;
  protocolId: string;
  modality_id: string;
  duration: number; // in minutes
}

export interface ModalitySection {
  key: string;
  label: string;
  protocols: AdminProtocolItem[];
}

export const STORAGE_KEY_PROTOCOL_DURATIONS = 'admin_protocol_durations';
export const STORAGE_KEY_CUSTOM_PROTOCOLS = 'admin_custom_protocols';

export const DEFAULT_ADMIN_SECTIONS: ModalitySection[] = [
  {
    key: 'ct',
    label: 'CT Scan',
    protocols: [
      { id: 1, name: 'CT Abdomen & Pelvis', protocolId: 'P-CT-ABD',  modality_id: 'ct', duration: 25 },
      { id: 2, name: 'CT Head/Brain',        protocolId: 'P-CT-HEAD', modality_id: 'ct', duration: 20 },
    ],
  },
  {
    key: 'mam',
    label: 'Mammography',
    protocols: [
      { id: 3, name: 'Bilateral Mammogram', protocolId: 'P-MAM-BILAT', modality_id: 'mammogram', duration: 20 },
    ],
  },
  {
    key: 'mri',
    label: 'MRI',
    protocols: [
      { id: 4, name: 'MRI Brain', protocolId: 'P-MRI-BRAIN', modality_id: 'mri', duration: 45 },
      { id: 5, name: 'MRI Spine', protocolId: 'P-MRI-SPINE', modality_id: 'mri', duration: 45 },
    ],
  },
  {
    key: 'usg',
    label: 'Ultrasound',
    protocols: [
      { id: 6, name: 'USG Abdomen', protocolId: 'P-USG-ABD', modality_id: 'ultrasound', duration: 15 },
      { id: 7, name: 'USG Pelvis',  protocolId: 'P-USG-PEL', modality_id: 'ultrasound', duration: 15 },
    ],
  },
  {
    key: 'xr',
    label: 'X-Ray',
    protocols: [
      { id: 8, name: 'X-Ray Chest PA', protocolId: 'P-XR-CHEST', modality_id: 'xray', duration:  5 },
      { id: 9, name: 'X-Ray Limb',     protocolId: 'P-XR-LIMB',  modality_id: 'xray', duration: 10 },
    ],
  },
];

@Injectable({
  providedIn: 'root',
})
export class ProtocolDurationService {
  private supabase = inject(SupabaseService);

  private cachedSections: ModalitySection[] | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
  private pendingRequest: Promise<ModalitySection[]> | null = null;

  /**
   * Helper to normalize modality identifiers across systems.
   */
  public normalizeModalityKey(modality: string): string {
    const m = (modality || '').trim().toLowerCase();
    if (m === 'ct' || m === 'ct scan' || m.includes('ct')) return 'ct';
    if (m === 'mam' || m === 'mammography' || m === 'mammogram') return 'mam';
    if (m === 'mri') return 'mri';
    if (m === 'usg' || m === 'ultrasound' || m.includes('ultra')) return 'usg';
    if (m === 'xr' || m === 'xray' || m === 'x-ray') return 'xr';
    return m;
  }

  /**
   * Reads persistent duration overrides saved locally by Admin.
   */
  private getLocalDurationOverrides(): Record<string, number> {
    if (typeof window === 'undefined') return {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROTOCOL_DURATIONS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  /**
   * Reads custom created protocols saved locally by Admin.
   */
  private getLocalCustomProtocols(): AdminProtocolItem[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_PROTOCOLS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  /**
   * Retrieves the structured modality sections with up-to-date durations.
   * Priority: Cache -> Supabase -> Backend API -> LocalStorage Overrides -> Baseline Defaults.
   */
  public async getSections(): Promise<ModalitySection[]> {
    // Check cache first
    const now = Date.now();
    if (this.cachedSections && (now - this.cacheTimestamp) < this.CACHE_DURATION) {
      return JSON.parse(JSON.stringify(this.cachedSections)); // Return deep copy
    }

    // If there's already a pending request, wait for it instead of making duplicate calls
    if (this.pendingRequest) {
      return this.pendingRequest;
    }

    // Create new request
    this.pendingRequest = this.loadSectionsInternal();
    
    try {
      const sections = await this.pendingRequest;
      return sections;
    } finally {
      this.pendingRequest = null;
    }
  }

  private async loadSectionsInternal(): Promise<ModalitySection[]> {
    // 1. Deep clone baseline sections
    const sections: ModalitySection[] = JSON.parse(JSON.stringify(DEFAULT_ADMIN_SECTIONS));

    // 2. Append local custom protocols if any
    const customList = this.getLocalCustomProtocols();
    for (const cp of customList) {
      const targetSecKey = this.normalizeModalityKey(cp.modality_id);
      const sec = sections.find((s) => s.key === targetSecKey);
      if (sec && !sec.protocols.some((p) => p.protocolId === cp.protocolId || p.id === cp.id)) {
        sec.protocols.push({ ...cp });
      }
    }

    // 3. Apply local duration overrides
    const overrides = this.getLocalDurationOverrides();
    for (const sec of sections) {
      for (const p of sec.protocols) {
        if (overrides[p.protocolId] !== undefined) {
          p.duration = overrides[p.protocolId];
        } else if (overrides[String(p.id)] !== undefined) {
          p.duration = overrides[String(p.id)];
        }
      }
    }

    // 4. Try loading from Backend API first (faster than Supabase)
    let apiLoaded = false;
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${apiUrl}/protocols`, { headers });
      if (res.ok) {
        const body = await res.json();
        if (body.success && Array.isArray(body.data)) {
          apiLoaded = true;
          for (const ap of body.data) {
            const apCode = (ap.protocolId || ap.id || '').toLowerCase();
            const apDur = Number(ap.duration);
            if (!isNaN(apDur) && apDur > 0) {
              for (const sec of sections) {
                for (const p of sec.protocols) {
                  const pCode = (p.protocolId || '').toLowerCase();
                  if (pCode === apCode || this.matchesBackendProtocol(p.protocolId, apCode)) {
                    if (overrides[p.protocolId] === undefined) {
                      p.duration = apDur;
                    }
                  }
                }
              }
            }
          }
        }
      }
    } catch {
      // API unreachable, try Supabase
    }

    // 5. Try loading from Supabase only if API failed (fallback)
    if (!apiLoaded) {
      try {
        const { data: supaProtocols, error } = await this.supabase.client
          .from('protocols')
          .select('*');

        if (!error && Array.isArray(supaProtocols) && supaProtocols.length > 0) {
        for (const sp of supaProtocols) {
          const spId = (sp.id || '').toLowerCase();
          const spCode = (sp.protocol_id || sp.id || '').toLowerCase();
          const spDur = Number(sp.duration);

          if (!isNaN(spDur) && spDur > 0) {
            for (const sec of sections) {
              for (const p of sec.protocols) {
                const pCode = (p.protocolId || '').toLowerCase();
                const pName = (p.name || '').toLowerCase();
                if (pCode === spCode || pCode === spId || pName === (sp.name || '').toLowerCase()) {
                  // Only apply if no explicit local override was set in this browser session
                  if (overrides[p.protocolId] === undefined) {
                    p.duration = spDur;
                  }
                }
              }
            }
            }
          }
        }
      } catch {
        // Supabase is offline/mock in this environment; fallback silently to local
      }
    }

    // Cache the result
    this.cachedSections = sections;
    this.cacheTimestamp = Date.now();
    return JSON.parse(JSON.stringify(sections)); // Return deep copy
  }

  private matchesBackendProtocol(protocolId: string, backendCode: string): boolean {
    const matches: Record<string, string> = {
      'P-CT-ABD': 'ct-abdomen',
      'P-CT-HEAD': 'ct-brain',
      'P-MAM-BILAT': 'mammo-bilat',
      'P-MRI-BRAIN': 'mri-brain',
      'P-MRI-SPINE': 'mri-spine',
      'P-USG-ABD': 'usg-abdomen',
      'P-USG-PEL': 'usg-pelvis',
      'P-XR-CHEST': 'xray-chest',
      'P-XR-LIMB': 'xray-extremity',
    };
    return matches[protocolId] === backendCode;
  }

  /**
   * Returns a flat array of all protocols configured by Admin, compatible with Receptionist New Booking.
   */
  public async getAllProtocols(): Promise<Protocol[]> {
    const sections = await this.getSections();
    const result: Protocol[] = [];

    for (const sec of sections) {
      for (const p of sec.protocols) {
        // Map to Receptionist standard Protocol shape
        result.push({
          id: p.protocolId || String(p.id),
          name: p.name,
          duration: p.duration,
          modality_id: p.modality_id,
        });
      }
    }

    return result;
  }

  /**
   * Filters protocols for the selected modality.
   */
  public async getProtocolsForModality(modalityId: string): Promise<Protocol[]> {
    const all = await this.getAllProtocols();
    const targetKey = this.normalizeModalityKey(modalityId);

    return all.filter((p) => {
      const pKey = this.normalizeModalityKey(p.modality_id || '');
      return pKey === targetKey;
    });
  }

  /**
   * Updates duration for a protocol and synchronizes it across:
   * 1. LocalStorage (instant local persistence across page reloads/refreshes)
   * 2. Supabase (if configured)
   * 3. Backend API / PostgreSQL
   */
  public async updateProtocolDuration(protocolId: string, newDuration: number): Promise<void> {
    if (newDuration < 5) return;

    // 1. Immediately persist to localStorage
    if (typeof window !== 'undefined') {
      try {
        const overrides = this.getLocalDurationOverrides();
        overrides[protocolId] = newDuration;
        localStorage.setItem(STORAGE_KEY_PROTOCOL_DURATIONS, JSON.stringify(overrides));
      } catch (err) {
        console.warn('Failed to save duration override to localStorage:', err);
      }
    }

    // 2. Invalidate cache to force refresh
    this.cachedSections = null;
    this.cacheTimestamp = 0;

    // 3. Persist to Supabase RPC if active
    try {
      await this.supabase.client.rpc('update_protocol_duration', {
        p_protocol_id: protocolId,
        p_duration: newDuration,
        p_admin_id: 38,
      });
    } catch {
      // Supabase offline/mock, continue
    }

    // 4. Persist to Backend API
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      // Map protocolId to backend ID if needed
      const backendId = this.mapToBackendProtocolId(protocolId);

      await fetch(`${apiUrl}/protocols/${backendId}/duration`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(newDuration),
      });
    } catch (err) {
      console.warn('Failed to sync duration to backend API:', err);
    }
  }

  /**
   * Saves a newly created protocol by Admin.
   */
  public async createProtocol(protocol: {
    modality: string;
    name: string;
    protocolId: string;
    duration: number;
  }): Promise<void> {
    const key = this.normalizeModalityKey(protocol.modality);
    const modIdMap: Record<string, string> = {
      ct: 'ct',
      mam: 'mammogram',
      mri: 'mri',
      usg: 'ultrasound',
      xr: 'xray',
    };
    const modId = modIdMap[key] || key;

    const newItem: AdminProtocolItem = {
      id: `custom-${Date.now()}`,
      name: protocol.name.trim(),
      protocolId: protocol.protocolId.trim(),
      modality_id: modId,
      duration: protocol.duration,
    };

    // Save to localStorage
    if (typeof window !== 'undefined') {
      try {
        const customs = this.getLocalCustomProtocols();
        customs.push(newItem);
        localStorage.setItem(STORAGE_KEY_CUSTOM_PROTOCOLS, JSON.stringify(customs));
      } catch (err) {
        console.warn('Failed to save custom protocol to localStorage:', err);
      }
    }

    // Clear cache to force refresh
    this.cachedSections = null;
    this.cacheTimestamp = 0;

    // Persist to Supabase RPC if available
    try {
      await this.supabase.client.rpc('create_radiology_protocol', {
        p_protocol_id: newItem.protocolId,
        p_protocol_name: newItem.name,
        p_duration: newItem.duration,
        p_modality_id: modId,
        p_created_by: 38,
      });
    } catch {
      // Ignore Supabase mock errors
    }

    // Persist to backend API
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch(`${apiUrl}/protocols`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: newItem.protocolId,
          name: newItem.name,
          duration: newItem.duration,
          modalityId: modId,
        }),
      });
    } catch {
      // Backend create optional
    }
  }

  private mapToBackendProtocolId(protocolId: string): string {
    const map: Record<string, string> = {
      'P-CT-ABD': 'ct-abdomen',
      'P-CT-HEAD': 'ct-brain',
      'P-MAM-BILAT': 'mammo-bilat',
      'P-MRI-BRAIN': 'mri-brain',
      'P-MRI-SPINE': 'mri-spine',
      'P-USG-ABD': 'usg-abdomen',
      'P-USG-PEL': 'usg-pelvis',
      'P-XR-CHEST': 'xray-chest',
      'P-XR-LIMB': 'xray-extremity',
    };
    return map[protocolId] || protocolId;
  }
}
