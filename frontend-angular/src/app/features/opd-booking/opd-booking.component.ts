import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PatientInformationComponent } from './components/patient-information/patient-information.component';
import { ModalitySelectorComponent } from './components/modality-selector/modality-selector.component';
import { ScanProtocolComponent } from './components/scan-protocol/scan-protocol.component';
import { GenerateTokenComponent } from './components/generate-token/generate-token.component';
import { TokenService } from '../../core/services/token.service';
import { Modality, Protocol, Token } from '../../core/models';
import { resolveApiUrl } from '../../core/services/api-url.helper';
import modalitiesRaw from '../../../assets/data/modalities.json';

const INITIAL_PATIENT_DATA = {
  name: '',
  age: null as number | null,
  gender: '',
  mobile: '',
  email: '',
  uhid: '',
  referringDoctor: '',
  patientSource: 'Outpatient (OP)',
  mobility: 'Ambulatory',
  purposeOfScan: '',
  priority: 'P3',
  scheduledDate: '',
  clinicalNotes: '',
};

const MODALITY_ORDER = ['ct', 'mammogram', 'mri', 'ultrasound', 'xray'];

@Component({
  selector: 'app-opd-booking',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PatientInformationComponent,
    ModalitySelectorComponent,
    ScanProtocolComponent,
    GenerateTokenComponent,
  ],
  templateUrl: './opd-booking.component.html',
  styleUrl: './opd-booking.component.css',
})
export class OpdBookingComponent implements OnInit {
  private tokenService = inject(TokenService);
  private cdr = inject(ChangeDetectorRef);

  modalities: Modality[] = [];
  allProtocols: Protocol[] = [];
  filteredProtocols: Protocol[] = [];

  patientData = { ...INITIAL_PATIENT_DATA };
  selectedModality: string | null = null;
  selectedProtocol: string | null = null;

  tokenData: any = null;
  isTokenGenerated = false;
  isSubmitting = false;
  errors: Record<string, string> = {};

  todayDate = new Date().toISOString().split('T')[0];

  priorityOptions = [
    { value: 'P1', label: 'P1 · Emergency' },
    { value: 'P2', label: 'P2 · Urgent' },
    { value: 'P3', label: 'P3 · Routine care' },
    { value: 'P4', label: 'P4 · Low priority' },
  ];

  ngOnInit(): void {
    this.fetchMetadata();
  }

  async fetchMetadata(): Promise<void> {
    try {
      const apiUrl = resolveApiUrl();
      const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const [modalitiesRes, protocolsRes] = await Promise.allSettled([
        fetch(`${apiUrl}/modalities`, { headers }),
        fetch(`${apiUrl}/protocols`, { headers }),
      ]);

      if (modalitiesRes.status === 'fulfilled' && modalitiesRes.value.ok) {
        const mBody = await modalitiesRes.value.json();
        if (mBody.success && Array.isArray(mBody.data) && mBody.data.length > 0) {
          this.modalities = mBody.data.sort((a: any, b: any) => {
            const indexA = MODALITY_ORDER.indexOf(a.id?.toLowerCase());
            const indexB = MODALITY_ORDER.indexOf(b.id?.toLowerCase());
            if (indexA !== -1 && indexB !== -1) return indexA - indexB;
            if (indexA !== -1) return -1;
            if (indexB !== -1) return 1;
            return (a.name || '').localeCompare(b.name || '');
          });
        }
      }

      if (protocolsRes.status === 'fulfilled' && protocolsRes.value.ok) {
        const pBody = await protocolsRes.value.json();
        if (pBody.success && Array.isArray(pBody.data) && pBody.data.length > 0) {
          this.allProtocols = pBody.data;
          this.cdr.detectChanges();
          return;
        }
      }
    } catch (e) {
      console.warn('Metadata fetch fallback to local:', e);
    }

    // Fallback to local modalities.json immediately without network wait
    const rawMods = (modalitiesRaw as any).modalities || [];
    this.modalities = rawMods.map((m: any) => ({ id: m.id, name: m.name }));
    const protos: Protocol[] = [];
    rawMods.forEach((m: any) => {
      (m.protocols || []).forEach((p: any) => {
        protos.push({ ...p, modality_id: m.id });
      });
    });
    this.allProtocols = protos;
    this.cdr.detectChanges();
  }

  onFieldChange(event: { field: string; value: any }): void {
    (this.patientData as any)[event.field] = event.value;
    if (this.errors[event.field]) {
      delete this.errors[event.field];
    }
    this.cdr.detectChanges();
  }

  onSelectModality(modalityId: string): void {
    this.selectedModality = modalityId;
    this.selectedProtocol = null;
    delete this.errors['modality'];

    const target = (modalityId || '').toLowerCase();
    this.filteredProtocols = this.allProtocols.filter((p) => {
      const pMod = (p.modality_id || (p as any).modalityId || '').toLowerCase();
      if (pMod === target) return true;
      if ((target.includes('mam') || target.includes('mammograph')) && (pMod.includes('mam') || pMod.includes('mammograph'))) return true;
      if (target === 'ct' && (pMod === 'ct' || pMod.includes('ct'))) return true;
      if (target === 'mri' && (pMod === 'mri' || pMod.includes('mr'))) return true;
      if ((target === 'usg' || target === 'ultrasound') && (pMod === 'usg' || pMod.includes('ultra') || pMod === 'ultrasound')) return true;
      if ((target === 'xray' || target === 'x-ray') && (pMod === 'xray' || pMod.includes('x-ray') || pMod === 'x-ray')) return true;
      return false;
    });
    this.cdr.detectChanges();
  }

  onSelectProtocol(protocolId: string): void {
    this.selectedProtocol = protocolId;
    delete this.errors['protocol'];
    this.cdr.detectChanges();
  }

  validate(): boolean {
    const errs: Record<string, string> = {};
    if (!this.patientData.name?.trim()) errs['name'] = 'Patient Name is required';
    if (!this.patientData.age) errs['age'] = 'Age is required';
    if (!this.patientData.gender) errs['gender'] = 'Gender is required';
    if (!this.selectedModality) errs['modality'] = 'Please select a modality';
    if (!this.selectedProtocol) errs['protocol'] = 'Please select a scan protocol';
    if (this.patientData.priority === 'P4' && !this.patientData.scheduledDate) {
      errs['scheduledDate'] = 'Scheduled date is required for P4';
    }
    this.errors = errs;
    this.cdr.detectChanges();
    return Object.keys(errs).length === 0;
  }

  async onGenerateToken(): Promise<void> {
    if (this.isSubmitting || this.isTokenGenerated) return;
    if (!this.validate()) return;

    this.isSubmitting = true;
    this.cdr.detectChanges(); // Immediately reflect "Generating Token..." state

    try {
      const now = new Date();
      const isScheduled = this.patientData.priority === 'P4';
      const generatedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

      // Immutable snapshots of currently selected modality and protocol at click time
      const selectedModalitySnapshot = this.selectedModality || '';
      const selectedProtocolSnapshot = this.selectedProtocol || '';
      const patientDataSnapshot = { ...this.patientData };

      const modalityObj = this.modalities.find((m) => m.id === selectedModalitySnapshot);
      const modalityName = modalityObj?.name || selectedModalitySnapshot;

      const protocolObj = this.allProtocols.find(
        (p) => p.id === selectedProtocolSnapshot || p.id.toLowerCase() === selectedProtocolSnapshot.toLowerCase()
      );
      const protocolName = protocolObj?.name || selectedProtocolSnapshot;
      const estWaitTime = protocolObj?.duration ? `${protocolObj.duration} min` : '20 min';

      // 1. Generate real token via backend API in PostgreSQL without delay
      const realToken = await this.tokenService.generateToken({
        uhid: patientDataSnapshot.uhid?.trim(),
        patientName: patientDataSnapshot.name.trim(),
        age: patientDataSnapshot.age ? Number(patientDataSnapshot.age) : null,
        gender: patientDataSnapshot.gender,
        mobile: patientDataSnapshot.mobile,
        email: patientDataSnapshot.email,
        modalityId: selectedModalitySnapshot,
        protocolId: selectedProtocolSnapshot,
        priority: patientDataSnapshot.priority || 'P3',
        scheduledDate: isScheduled ? patientDataSnapshot.scheduledDate : undefined,
        clinicalNotes: patientDataSnapshot.clinicalNotes,
        referringDoctor: patientDataSnapshot.referringDoctor,
        patientSource: patientDataSnapshot.patientSource || 'Outpatient (OP)',
        mobility: patientDataSnapshot.mobility || 'Ambulatory',
      });

      if (realToken) {
        const tokNum = realToken.tokenNumber || realToken.token_number || realToken.id;
        const tokStr = String(tokNum || '');
        const seqPart = tokStr.includes('-') ? tokStr.split('-')[1] : tokStr;
        const roomDisplay = (realToken as any).room?.name || (realToken as any).rooms?.name || realToken.roomId || 'Room 101';
        const roomNum = selectedModalitySnapshot.toLowerCase().includes('mam') ? 'R-105' : (realToken.roomId || 'R-101');
        const resolvedProtocolName = (realToken as any).protocol?.name || protocolName;

        this.tokenData = {
          id: realToken.id,
          tokenNumber: tokStr,
          patientName: (realToken as any).patient?.name || patientDataSnapshot.name,
          patient: (realToken as any).patient?.name || patientDataSnapshot.name,
          patientSource: patientDataSnapshot.patientSource || 'Outpatient (OP)',
          mobility: patientDataSnapshot.mobility || 'Ambulatory',
          patientNumber: seqPart,
          modality: modalityName,
          room: roomDisplay,
          roomNumber: roomNum,
          protocolName: resolvedProtocolName,
          generatedTime,
          estWait: estWaitTime,
          isScheduled,
          scheduledDate: patientDataSnapshot.scheduledDate,
        };
        this.isTokenGenerated = true;
      }
    } catch (err: any) {
      console.error('Error in token generation:', err);
    } finally {
      this.isSubmitting = false;
      this.cdr.detectChanges(); // Immediately triggers view re-render with generated token card!
    }
  }

  onBookNextPatient(): void {
    this.isTokenGenerated = false;
    this.tokenData = null;
    this.patientData = { ...INITIAL_PATIENT_DATA };
    this.selectedModality = null;
    this.selectedProtocol = null;
    this.filteredProtocols = [];
    this.errors = {};
    this.cdr.detectChanges();
  }
}
