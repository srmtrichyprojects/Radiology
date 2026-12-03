import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ConsultationService, AvailableStaffDto, SendDiscussionRequestDto } from '../../../../core/services/consultation.service';
import { BIO_BREAK_DURATION_SECONDS } from '../../../../core/utils/wait-calculation.util';

@Component({
  selector: 'app-break-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './break-modal.component.html',
  styleUrls: ['./break-modal.component.css']
})
export class BreakModalComponent implements OnInit, OnChanges {
  @Input() show: boolean = false;
  @Input() currentPatient: any = null;
  @Input() selectedRoom: any = null;
  @Input() loggedInUser: any = null;
  @Input() doctorDbId: any = null;
  @Input() activeToken: any = null;
  @Input() isOnBioBreak: boolean = false;
  @Input() bioBreakSecondsLeft: number = BIO_BREAK_DURATION_SECONDS;

  @Output() close = new EventEmitter<void>();
  @Output() toast = new EventEmitter<string>();
  @Output() startBioBreak = new EventEmitter<void>();
  @Output() endBioBreak = new EventEmitter<void>();
  @Output() discussionRequestSent = new EventEmitter<void>();

  private consultationService = inject(ConsultationService);

  selectedOption: 'bio' | 'expert' | null = null;
  targetDoctorId: string = '';
  clinicalNotes: string = '';
  
  // Phase 2 fields
  requestedDurationMinutes: number = 30;
  selectedDutyCoverCategory: string = '';
  selectedDutyCoverPersonId: number = 0;
  
  availableDoctors: AvailableStaffDto[] = [];
  dutyCoverStaff: AvailableStaffDto[] = [];
  
  isLoadingDoctors: boolean = false;
  isLoadingDutyCover: boolean = false;
  isSubmitting: boolean = false;
  
  showConfirmation: boolean = false;
  showClinicalNotesError: boolean = false;
  assignedDoctorName: string = '';

  constructor() {}

  ngOnInit(): void {
    if (this.show) {
      this.loadAvailableDoctors();
      this.resolveAssignedDoctor();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['show'] && this.show) {
      this.loadAvailableDoctors();
      this.resolveAssignedDoctor();
    }
    if (changes['selectedRoom']) {
      this.resolveAssignedDoctor();
    }
  }

  resolveAssignedDoctor(): void {
    // Try to get assigned doctor from room data
    if (this.selectedRoom?.assigned_doctor_name) {
      this.assignedDoctorName = this.selectedRoom.assigned_doctor_name;
    } else if (this.selectedRoom?.assignedDoctorName) {
      this.assignedDoctorName = this.selectedRoom.assignedDoctorName;
    } else if (this.loggedInUser?.name) {
      // Fallback to logged-in user if room assignment not available
      this.assignedDoctorName = this.loggedInUser.name;
    } else {
      this.assignedDoctorName = 'Unknown Doctor';
    }
  }

  get effectiveDoctorDbId(): number | null {
    if (this.doctorDbId) return Number(this.doctorDbId);
    if (this.loggedInUser?.id && !isNaN(Number(this.loggedInUser.id))) {
      return Number(this.loggedInUser.id);
    }
    return null;
  }

  async loadAvailableDoctors(): Promise<void> {
    if (!this.effectiveDoctorDbId) return;

    try {
      this.isLoadingDoctors = true;
      // Get radiologists for consulting doctor dropdown
      this.availableDoctors = await this.consultationService.getDutyCoverStaff('Radiologist', this.effectiveDoctorDbId);
      
      // Add fallback doctors if API returns empty or fails
      if (this.availableDoctors.length === 0) {
        this.availableDoctors = [
          { userId: 1001, employeeId: 'EMP-R02', fullName: 'Dr. Ramesh Kumar', role: 'Radiologist', isAvailable: true },
          { userId: 1002, employeeId: 'EMP-R03', fullName: 'Dr. Anjali Nair', role: 'Radiologist', isAvailable: true },
          { userId: 1003, employeeId: 'EMP-R05', fullName: 'Dr. Lakshmi Iyer', role: 'Radiologist', isAvailable: true },
          { userId: 1004, employeeId: 'EMP-R04', fullName: 'Dr. Venkatesh Prabhu', role: 'Radiologist', isAvailable: true }
        ];
      }
    } catch (err) {
      console.error('Error fetching available doctors:', err);
      // Provide fallback doctors on error
      this.availableDoctors = [
        { userId: 1001, employeeId: 'EMP-R02', fullName: 'Dr. Ramesh Kumar', role: 'Radiologist', isAvailable: true },
        { userId: 1002, employeeId: 'EMP-R03', fullName: 'Dr. Anjali Nair', role: 'Radiologist', isAvailable: true },
        { userId: 1003, employeeId: 'EMP-R05', fullName: 'Dr. Lakshmi Iyer', role: 'Radiologist', isAvailable: true },
        { userId: 1004, employeeId: 'EMP-R04', fullName: 'Dr. Venkatesh Prabhu', role: 'Radiologist', isAvailable: true }
      ];
    } finally {
      this.isLoadingDoctors = false;
    }
  }

  async loadDutyCoverStaff(category: string): Promise<void> {
    if (!this.effectiveDoctorDbId || !category) {
      this.dutyCoverStaff = [];
      this.selectedDutyCoverPersonId = 0; // Clear selected person when category changes
      return;
    }

    // Clear selected person when category changes
    this.selectedDutyCoverPersonId = 0;

    try {
      this.isLoadingDutyCover = true;
      this.dutyCoverStaff = await this.consultationService.getDutyCoverStaff(category, this.effectiveDoctorDbId);
      
      // Add fallback staff if API returns empty or fails
      if (this.dutyCoverStaff.length === 0) {
        this.dutyCoverStaff = this.getFallbackDutyCoverStaff(category);
      }
    } catch (err) {
      console.error('Error fetching duty-cover staff:', err);
      // Provide fallback staff on error
      this.dutyCoverStaff = this.getFallbackDutyCoverStaff(category);
    } finally {
      this.isLoadingDutyCover = false;
    }
  }

  private getFallbackDutyCoverStaff(category: string): AvailableStaffDto[] {
    const staffByCategory: { [key: string]: AvailableStaffDto[] } = {
      'PGStudent': [
        { userId: 2001, employeeId: 'EMP-PG1', fullName: 'Prathiksha', role: 'PGStudent', isAvailable: true }
      ],
      'UGStudent': [
        { userId: 2002, employeeId: 'EMP-UG1', fullName: 'Santhya', role: 'UGStudent', isAvailable: true }
      ],
      'Intern': [
        { userId: 2003, employeeId: 'EMP-IN1', fullName: 'Smrithi', role: 'Intern', isAvailable: true }
      ],
      'Technician': [
        { userId: 2004, employeeId: 'EMP-TEC01', fullName: 'Aarush', role: 'Technician', isAvailable: true }
      ],
      'Nurse': [
        { userId: 2005, employeeId: 'EMP-N01', fullName: 'Karthik', role: 'Nurse', isAvailable: true },
        { userId: 2006, employeeId: 'EMP-N02', fullName: 'Meena', role: 'Nurse', isAvailable: true },
        { userId: 2007, employeeId: 'EMP-N03', fullName: 'Suresh', role: 'Nurse', isAvailable: true }
      ]
    };

    return staffByCategory[category] || [];
  }

  handleClose(): void {
    this.selectedOption = null;
    this.targetDoctorId = '';
    this.clinicalNotes = '';
    this.requestedDurationMinutes = 30;
    this.selectedDutyCoverCategory = '';
    this.selectedDutyCoverPersonId = 0;
    this.dutyCoverStaff = [];
    this.showConfirmation = false;
    this.showClinicalNotesError = false;
    this.close.emit();
  }

  async handleSendExpertRequest(e: Event): Promise<void> {
    e.preventDefault();
    
    this.showClinicalNotesError = false;

    // Validation
    if (!this.targetDoctorId) {
      this.toast.emit('Please select a consulting doctor.');
      return;
    }

    if (!this.requestedDurationMinutes || this.requestedDurationMinutes < 1) {
      this.toast.emit('Please enter a valid duration (must be a positive number).');
      return;
    }

    if (!Number.isInteger(this.requestedDurationMinutes)) {
      this.toast.emit('Duration must be a whole number.');
      return;
    }

    if (!this.selectedDutyCoverCategory) {
      this.toast.emit('Please select a duty-cover category.');
      return;
    }

    if (!this.selectedDutyCoverPersonId) {
      this.toast.emit('Please select a duty-cover person.');
      return;
    }

    if (!this.clinicalNotes || this.clinicalNotes.trim() === '') {
      this.showClinicalNotesError = true;
      this.toast.emit('Clinical notes are required and cannot be empty.');
      return;
    }

    // Show confirmation dialog instead of submitting immediately
    this.showConfirmation = true;
  }

  cancelConfirmation(): void {
    this.showConfirmation = false;
  }

  getSelectedDoctorName(): string {
    const doctor = this.availableDoctors.find(d => d.userId === Number(this.targetDoctorId));
    return doctor ? `${doctor.fullName} (${doctor.employeeId})` : 'Unknown';
  }

  getSelectedDutyCoverName(): string {
    // Debug: Log the search parameters and types
    console.log('getSelectedDutyCoverName - selectedDutyCoverPersonId:', this.selectedDutyCoverPersonId, typeof this.selectedDutyCoverPersonId);
    console.log('getSelectedDutyCoverName - dutyCoverStaff:', this.dutyCoverStaff);
    
    // Convert to number for comparison (HTML select might store as string)
    const selectedId = Number(this.selectedDutyCoverPersonId);
    
    const person = this.dutyCoverStaff.find(s => s.userId === selectedId);
    console.log('getSelectedDutyCoverName - found person:', person);
    
    if (person) {
      return `${person.fullName} (${person.employeeId})`;
    }
    
    // Fallback: try to find in all possible staff if dutyCoverStaff was cleared
    const allStaff = this.getAllDutyCoverStaff();
    const fallbackPerson = allStaff.find(s => s.userId === selectedId);
    console.log('getSelectedDutyCoverName - fallback person:', fallbackPerson);
    
    return fallbackPerson ? `${fallbackPerson.fullName} (${fallbackPerson.employeeId})` : 'Unknown';
  }

  private getAllDutyCoverStaff(): AvailableStaffDto[] {
    // Return all possible staff from all categories
    return [
      ...this.getFallbackDutyCoverStaff('PGStudent'),
      ...this.getFallbackDutyCoverStaff('UGStudent'),
      ...this.getFallbackDutyCoverStaff('Intern'),
      ...this.getFallbackDutyCoverStaff('Technician'),
      ...this.getFallbackDutyCoverStaff('Nurse')
    ];
  }

  getDutyCoverCategoryDisplay(): string {
    const mapping: { [key: string]: string } = {
      'PGStudent': 'PG',
      'Intern': 'Intern',
      'UGStudent': 'UG',
      'Nurse': 'Nurse',
      'Technician': 'Technician'
    };
    return mapping[this.selectedDutyCoverCategory] || this.selectedDutyCoverCategory;
  }

  async confirmAndSend(): Promise<void> {
    console.log('=== confirmAndSend called ===');
    console.log('effectiveDoctorDbId:', this.effectiveDoctorDbId);
    console.log('selectedRoom:', this.selectedRoom);
    console.log('targetDoctorId:', this.targetDoctorId);
    console.log('selectedDutyCoverPersonId:', this.selectedDutyCoverPersonId, typeof this.selectedDutyCoverPersonId);
    
    // Prevent double submission
    if (this.isSubmitting) {
      console.log('=== Already submitting, ignoring duplicate call ===');
      return;
    }
    
    if (!this.effectiveDoctorDbId) {
      this.toast.emit('Unable to resolve requesting doctor database ID.');
      return;
    }

    if (!this.selectedRoom?.id) {
      this.toast.emit('Unable to resolve assigned room.');
      return;
    }

    const selectedDoctor = this.availableDoctors.find(d => d.userId === Number(this.targetDoctorId));
    console.log('selectedDoctor:', selectedDoctor);
    
    if (!selectedDoctor) {
      this.toast.emit('Selected consulting doctor not found.');
      return;
    }

    // Convert to number for comparison (HTML select stores as string)
    const selectedDutyCoverPersonId = Number(this.selectedDutyCoverPersonId);

    // Try to find in current dutyCoverStaff first, then fallback to all staff
    let selectedDutyCover = this.dutyCoverStaff.find(s => s.userId === selectedDutyCoverPersonId);
    if (!selectedDutyCover) {
      console.log('Duty-cover person not found in current staff, searching all categories...');
      const allStaff = this.getAllDutyCoverStaff();
      selectedDutyCover = allStaff.find(s => s.userId === selectedDutyCoverPersonId);
    }
    console.log('selectedDutyCover:', selectedDutyCover);

    if (!selectedDutyCover) {
      this.toast.emit('Selected duty-cover person not found.');
      return;
    }

    try {
      this.isSubmitting = true;

      const payload: SendDiscussionRequestDto = {
        fromDoctorId: this.effectiveDoctorDbId.toString(),
        fromDoctorName: this.assignedDoctorName || this.loggedInUser?.name || 'Doctor',
        fromRoomId: this.selectedRoom.id,
        fromRoomName: this.selectedRoom.name,
        toDoctorId: this.targetDoctorId,
        toDoctorName: selectedDoctor.fullName,
        patientId: this.activeToken?.patient_id || 0,
        tokenNumber: this.activeToken?.token_number || '',
        patientName: this.activeToken?.patient_name || 'Patient',
        protocol: this.activeToken?.protocol || 'Radiology Scan',
        notes: this.clinicalNotes.trim(),
        requestedDurationMinutes: this.requestedDurationMinutes,
        dutyCoverPersonId: selectedDutyCoverPersonId,
        dutyCoverCategory: this.selectedDutyCoverCategory
      };

      console.log('=== Sending payload to API ===', JSON.stringify(payload, null, 2));
      
      const result = await this.consultationService.sendExpertDiscussionRequest(payload);
      
      console.log('=== API result ===', JSON.stringify(result, null, 2));
      console.log('result.success:', result.success);
      console.log('result.message:', result.message);

      if (result.success) {
        console.log('=== Success! Closing dialogs and showing toast ===');
        
        // Show success toast
        this.toast.emit('Expert Discussion Request Sent Successfully');

        // Emit event to refresh discussion state
        window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
        this.discussionRequestSent.emit();
        
        // Close confirmation dialog first
        this.showConfirmation = false;
        
        // Small delay to ensure confirmation closes before main modal
        setTimeout(() => {
          this.handleClose();
          console.log('=== Main modal closed ===');
        }, 100);
        
        console.log('=== Confirmation dialog closed ===');
      } else {
        console.log('=== API returned failure ===');
        console.error('API error message:', result.message);
        // Keep confirmation dialog open on failure
        this.toast.emit(result.message || 'Failed to send discussion request');
      }
    } catch (err: any) {
      console.error('=== Unexpected error in confirmAndSend ===', err);
      console.error('Error details:', {
        message: err.message,
        error: err.error,
        status: err.status,
        statusText: err.statusText
      });
      
      // Extract meaningful error message
      let errorMessage = 'An unexpected error occurred while sending discussion request';
      if (err.error?.message) {
        errorMessage = err.error.message;
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      // Keep confirmation dialog open on error
      this.toast.emit(errorMessage);
    } finally {
      this.isSubmitting = false;
      console.log('=== isSubmitting set to false ===');
    }
  }

  handleBioBreakConfirm(): void {
    this.startBioBreak.emit();
    this.handleClose();
  }

  formatTimer(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
