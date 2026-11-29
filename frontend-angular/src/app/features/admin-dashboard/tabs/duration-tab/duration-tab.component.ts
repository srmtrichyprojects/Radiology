import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../../core/services/supabase.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ProtocolDurationService } from '../../../../core/services/protocol-duration.service';

const MODALITY_ORDER = ['ultrasound', 'ct', 'mri', 'xray', 'mammogram', 'doppler'];

const DEFAULT_MODALITIES = [
  { id: 'ultrasound', name: 'Ultrasound' },
  { id: 'ct', name: 'CT' },
  { id: 'mri', name: 'MRI' },
  { id: 'xray', name: 'X-Ray' },
  { id: 'mammogram', name: 'Mammogram' },
  { id: 'doppler', name: 'Doppler' },
];

const DEFAULT_PROTOCOLS = [
  { id: 'usg-abdomen', name: 'Abdomen Ultrasound', modality_id: 'ultrasound', duration: 15 },
  { id: 'usg-pelvis', name: 'Pelvis Ultrasound', modality_id: 'ultrasound', duration: 15 },
  { id: 'usg-obs', name: 'Obstetric Ultrasound', modality_id: 'ultrasound', duration: 20 },
  { id: 'ct-brain', name: 'CT Brain Plain', modality_id: 'ct', duration: 10 },
  { id: 'ct-chest', name: 'CT Chest Contrast', modality_id: 'ct', duration: 20 },
  { id: 'ct-abdomen', name: 'CT Abdomen & Pelvis', modality_id: 'ct', duration: 25 },
  { id: 'mri-brain', name: 'MRI Brain Routine', modality_id: 'mri', duration: 30 },
  { id: 'mri-spine', name: 'MRI Lumbar Spine', modality_id: 'mri', duration: 35 },
  { id: 'mri-knee', name: 'MRI Knee Joint', modality_id: 'mri', duration: 30 },
  { id: 'xray-chest', name: 'X-Ray Chest PA', modality_id: 'xray', duration: 5 },
  { id: 'xray-spine', name: 'X-Ray Spine AP/LAT', modality_id: 'xray', duration: 10 },
  { id: 'mammo-bilat', name: 'Bilateral Mammogram', modality_id: 'mammogram', duration: 20 },
  { id: 'dop-carotid', name: 'Carotid Doppler', modality_id: 'doppler', duration: 25 },
  { id: 'dop-lower-limb', name: 'Lower Limb Venous Doppler', modality_id: 'doppler', duration: 30 },
];

@Component({
  selector: 'app-duration-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './duration-tab.component.html',
  styleUrls: ['./duration-tab.component.css']
})
export class DurationTabComponent implements OnInit {
  @Input() loggedInUser: any = null;

  rawModalities: any[] = [];
  rawProtocols: any[] = [];
  loading: boolean = true;
  error: string | null = null;
  updatingProtocolId: string | null = null;

  showCreateModal: boolean = false;
  isSavingProtocol: boolean = false;
  createError: string | null = null;
  successMessage: string = '';

  newProtocol = {
    protocolId: '',
    protocolName: '',
    modalityId: 'ultrasound',
    duration: 15
  };

  constructor(
    private supabase: SupabaseService,
    private authService: AuthService,
    private protocolDurationService: ProtocolDurationService
  ) {}

  ngOnInit(): void {
    this.fetchDurationData();
  }

  get adminDbId(): number {
    const user = this.loggedInUser || this.authService.currentUser;
    return (user?.id && typeof user.id === 'number') ? user.id : 38;
  }

  async fetchDurationData(): Promise<void> {
    try {
      this.loading = true;
      this.error = null;

      const [modalitiesRes, protocolsRes] = await Promise.all([
        this.supabase.client.from('modalities').select('*'),
        this.supabase.client.from('protocols').select('*').order('name'),
      ]);

      if (Array.isArray(modalitiesRes.data) && modalitiesRes.data.length > 0) {
        this.rawModalities = [...modalitiesRes.data].sort((a, b) => {
          const indexA = MODALITY_ORDER.indexOf(a.id?.toLowerCase());
          const indexB = MODALITY_ORDER.indexOf(b.id?.toLowerCase());
          if (indexA !== -1 && indexB !== -1) return indexA - indexB;
          if (indexA !== -1) return -1;
          if (indexB !== -1) return 1;
          return (a.name || '').localeCompare(b.name || '');
        });
      } else {
        this.rawModalities = DEFAULT_MODALITIES;
      }

      if (Array.isArray(protocolsRes.data) && protocolsRes.data.length > 0) {
        this.rawProtocols = protocolsRes.data;
      } else {
        this.rawProtocols = DEFAULT_PROTOCOLS;
      }
    } catch (err: any) {
      console.warn('Failed to load duration data from Supabase, using defaults:', err);
      this.rawModalities = DEFAULT_MODALITIES;
      this.rawProtocols = DEFAULT_PROTOCOLS;
    } finally {
      this.loading = false;
    }
  }

  get groupedModalities(): any[] {
    return this.rawModalities.map((mod) => ({
      ...mod,
      protocols: this.rawProtocols.filter(
        (p) => (p.modality_id || '').toLowerCase() === (mod.id || '').toLowerCase()
      ),
    }));
  }

  async handleUpdateDuration(protocolId: string, newDuration: number): Promise<void> {
    if (newDuration < 5) return;
    try {
      this.updatingProtocolId = protocolId;
      this.error = null;

      await this.protocolDurationService.updateProtocolDuration(protocolId, newDuration);

      await this.supabase.client.rpc('update_protocol_duration', {
        p_protocol_id: protocolId,
        p_duration: newDuration,
        p_admin_id: this.adminDbId,
      });

      this.rawProtocols = this.rawProtocols.map((p) =>
        p.id === protocolId ? { ...p, duration: newDuration } : p
      );
    } catch (err: any) {
      console.warn('update_protocol_duration error (optimistic update applied):', err);
      this.rawProtocols = this.rawProtocols.map((p) =>
        p.id === protocolId ? { ...p, duration: newDuration } : p
      );
    } finally {
      this.updatingProtocolId = null;
    }
  }

  handleIncrement(protocolId: string, currentDuration: number): void {
    this.handleUpdateDuration(protocolId, currentDuration + 1);
  }

  handleDecrement(protocolId: string, currentDuration: number): void {
    if (currentDuration <= 5) return;
    this.handleUpdateDuration(protocolId, currentDuration - 1);
  }

  openCreate(): void {
    this.newProtocol = {
      protocolId: '',
      protocolName: '',
      modalityId: this.rawModalities[0]?.id || 'ultrasound',
      duration: 15
    };
    this.createError = null;
    this.showCreateModal = true;
  }

  async handleCreateProtocol(): Promise<void> {
    const pId = this.newProtocol.protocolId.trim().toLowerCase();
    const pName = this.newProtocol.protocolName.trim();
    if (!pId || !pName) {
      this.createError = 'Protocol ID and Name are required.';
      return;
    }

    try {
      this.isSavingProtocol = true;
      this.createError = null;

      await this.supabase.client.rpc('create_radiology_protocol', {
        p_protocol_id: pId,
        p_protocol_name: pName,
        p_duration: Number(this.newProtocol.duration),
        p_modality_id: this.newProtocol.modalityId,
        p_created_by: this.adminDbId,
      });

      this.rawProtocols.push({
        id: pId,
        name: pName,
        modality_id: this.newProtocol.modalityId,
        duration: Number(this.newProtocol.duration)
      });

      this.showCreateModal = false;
      this.successMessage = `Protocol "${pName}" created successfully.`;
      setTimeout(() => (this.successMessage = ''), 4000);
    } catch (err: any) {
      this.createError = err.message || 'Failed to create protocol.';
    } finally {
      this.isSavingProtocol = false;
    }
  }
}
