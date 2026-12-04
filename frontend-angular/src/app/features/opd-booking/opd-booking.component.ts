import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PatientInformationComponent } from './components/patient-information/patient-information.component';
import { ModalitySelectorComponent } from './components/modality-selector/modality-selector.component';
import { ScanProtocolComponent } from './components/scan-protocol/scan-protocol.component';
import { GenerateTokenComponent } from './components/generate-token/generate-token.component';
import { TokenService } from '../../core/services/token.service';
import { ProtocolDurationService } from '../../core/services/protocol-duration.service';
import { MachineAvailabilityService } from '../../core/services/machine-availability.service';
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
  appointmentDate: '',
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
  private protocolDurationService = inject(ProtocolDurationService);
  private machineAvailabilityService = inject(MachineAvailabilityService);
  private cdr = inject(ChangeDetectorRef);

  modalities: Modality[] = [];
  allProtocols: Protocol[] = [];
  filteredProtocols: Protocol[] = [];
  lockedDates: string[] = []; // Machine-locked dates for selected modality

  patientData = { ...INITIAL_PATIENT_DATA };
  selectedModality: string | null = null;
  selectedProtocol: string | null = null;

  tokenData: any = null;
  isTokenGenerated = false;
  isSubmitting = false;
  errors: Record<string, string> = {};

  todayDate = new Date().toISOString().split('T')[0];
  minDate = this.todayDate;
  maxDate = '';

  priorityOptions = [
    { value: 'P1', label: 'P1 · Emergency' },
    { value: 'P2', label: 'P2 · Urgent' },
    { value: 'P3', label: 'P3 · Routine care' },
    { value: 'P4', label: 'P4 · Low priority' },
  ];

  ngOnInit(): void {
    this.fetchMetadata();
    this.updateDateRangeForPriority(this.patientData.priority);
  }

  async fetchMetadata(): Promise<void> {
    // Don't fetch if already loaded
    if (this.allProtocols.length > 0) {
      return;
    }

    try {
      this.allProtocols = await this.protocolDurationService.getAllProtocols();
    } catch (e) {
      console.warn('Metadata fetch fallback to local:', e);
    }

    this.modalities = [
      { id: 'ct', name: 'CT Scan' },
      { id: 'mammogram', name: 'Mammography' },
      { id: 'mri', name: 'MRI' },
      { id: 'ultrasound', name: 'Ultrasound (USG)' },
      { id: 'xray', name: 'X-Ray' },
    ];

    if (this.selectedModality) {
      this.filteredProtocols = await this.protocolDurationService.getProtocolsForModality(this.selectedModality);
    }
    this.cdr.detectChanges();
  }

  onFieldChange(event: { field: string; value: any }): void {
    (this.patientData as any)[event.field] = event.value;
    if (this.errors[event.field]) {
      delete this.errors[event.field];
    }
    
    // When priority changes, update date range and validate appointment date
    if (event.field === 'priority') {
      this.updateDateRangeForPriority(event.value);
      if (this.patientData.appointmentDate) {
        this.validateAppointmentDate();
      }
    }
    
    // When appointment date changes, validate it
    if (event.field === 'appointmentDate') {
      this.validateAppointmentDate();
    }
    
    this.cdr.detectChanges();
  }

  async onSelectModality(modalityId: string): Promise<void> {
    this.selectedModality = modalityId;
    this.selectedProtocol = null;
    delete this.errors['modality'];

    this.filteredProtocols = await this.protocolDurationService.getProtocolsForModality(modalityId);
    
    // Fetch machine-locked dates for this modality
    await this.fetchLockedDatesForModality(modalityId);
    
    // Revalidate appointment date if selected
    if (this.patientData.appointmentDate) {
      this.validateAppointmentDate();
    }
    
    this.cdr.detectChanges();
  }

  async fetchLockedDatesForModality(modalityId: string): Promise<void> {
    try {
      this.lockedDates = await this.machineAvailabilityService.getLockedDatesForModality(modalityId);
      console.log(`Loaded ${this.lockedDates.length} locked dates for ${modalityId}:`, this.lockedDates);
    } catch (error) {
      console.error('Error fetching locked dates:', error);
      this.lockedDates = [];
    }
  }

  updateDateRangeForPriority(priority: string): void {
    const range = this.machineAvailabilityService.getAllowedDateRange(priority);
    this.minDate = range.minDate;
    this.maxDate = range.maxDate;
  }

  validateAppointmentDate(): void {
    // MANDATORY: Check for empty, null, undefined, and whitespace-only values
    const appointmentDate = this.patientData.appointmentDate?.trim();
    if (!appointmentDate) {
      // Show mandatory validation error
      this.errors['appointmentDate'] = 'Please select an appointment date.';
      return;
    }

    // 1. Validate priority-based booking window
    const priorityValidation = this.machineAvailabilityService.validateAppointmentDate(
      this.patientData.priority,
      appointmentDate
    );

    if (!priorityValidation.isValid) {
      this.errors['appointmentDate'] = priorityValidation.error || 'Invalid appointment date';
      return;
    }

    // 2. Check if date is machine-locked for selected modality
    if (this.selectedModality && this.lockedDates.includes(appointmentDate)) {
      const modalityName = this.modalities.find(m => m.id === this.selectedModality)?.name || this.selectedModality;
      this.errors['appointmentDate'] = `${appointmentDate} is not available. The ${modalityName} machine is locked on this date.`;
      return;
    }

    // Clear error if validation passed
    delete this.errors['appointmentDate'];
  }

  getBookingWindowHint(): string {
    return this.machineAvailabilityService.getBookingWindowDescription(this.patientData.priority);
  }

  isDateDisabled(dateStr: string): boolean {
    // Check if date is in locked dates for selected modality
    return this.selectedModality ? this.lockedDates.includes(dateStr) : false;
  }

  onSelectProtocol(protocolId: string): void {
    this.selectedProtocol = protocolId;
    delete this.errors['protocol'];
    
    // Update date range for current priority when protocol is selected
    this.updateDateRangeForPriority(this.patientData.priority);
    
    // Revalidate appointment date if already selected
    if (this.patientData.appointmentDate) {
      this.validateAppointmentDate();
    }
    
    this.cdr.detectChanges();
  }

  validate(): boolean {
    const errs: Record<string, string> = {};
    if (!this.patientData.name?.trim()) errs['name'] = 'Patient Name is required';
    if (!this.patientData.age) errs['age'] = 'Age is required';
    if (!this.patientData.gender) errs['gender'] = 'Gender is required';
    if (!this.selectedModality) errs['modality'] = 'Please select a modality';
    if (!this.selectedProtocol) errs['protocol'] = 'Please select a scan protocol';
    
    // MANDATORY: Appointment date is required for ALL priorities (P1, P2, P3, P4)
    // Check for empty, null, undefined, and whitespace-only values
    const appointmentDate = this.patientData.appointmentDate?.trim();
    if (!appointmentDate) {
      errs['appointmentDate'] = 'Please select an appointment date.';
    } else {
      // Past date check
      const selectedDate = new Date(appointmentDate);
      const today = new Date(this.todayDate);
      if (selectedDate < today) {
        errs['appointmentDate'] = 'Appointment date cannot be in the past';
      } else {
        // Priority-based validation
        const priorityValidation = this.machineAvailabilityService.validateAppointmentDate(
          this.patientData.priority,
          appointmentDate
        );
        if (!priorityValidation.isValid) {
          errs['appointmentDate'] = priorityValidation.error || 'Invalid appointment date for selected priority';
        }
        
        // Machine availability check
        if (this.selectedModality && this.lockedDates.includes(appointmentDate)) {
          const modalityName = this.modalities.find(m => m.id === this.selectedModality)?.name || this.selectedModality;
          errs['appointmentDate'] = `${appointmentDate} is not available. The ${modalityName} machine is locked on this date.`;
        }
      }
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
      const configuredDuration = protocolObj?.duration || 20;
      const estWaitTime = `${configuredDuration} min`;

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
        duration: configuredDuration,
        estimatedDuration: `${configuredDuration}m`,
        scheduledDate: patientDataSnapshot.appointmentDate || '', // Send empty string if not provided
        clinicalNotes: patientDataSnapshot.clinicalNotes,
        referringDoctor: patientDataSnapshot.referringDoctor,
        patientSource: patientDataSnapshot.patientSource || 'Outpatient (OP)',
        mobility: patientDataSnapshot.mobility || 'Ambulatory',
      });

      if (!realToken) {
        // Should never reach here as generateToken now throws on failure
        this.errors['general'] = 'Failed to generate token. Please try again.';
        return;
      }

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
        scheduledDate: patientDataSnapshot.appointmentDate,
      };
      this.isTokenGenerated = true;
    } catch (err: any) {
      console.error('Error in token generation:', err);
      // Display clear error to user instead of silently failing
      this.errors['general'] = err.message || 'Failed to generate token. Please check your connection and try again.';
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
    this.fetchMetadata();
    this.cdr.detectChanges();
  }
}
