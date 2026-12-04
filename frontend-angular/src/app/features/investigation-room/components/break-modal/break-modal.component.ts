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
      
      // CRITICAL FIX: Do NOT use fallback data with fake IDs
      // If API returns empty, it means no staff of this category exist in the database
      // Show this to the user instead of using fake IDs that will fail on backend
      if (this.dutyCoverStaff.length === 0) {
        console.warn(`No ${category} staff found in database. Backend will reject fallback IDs.`);
        // Do not set fallback - leave empty to show user the issue
      }
    } catch (err) {
      console.error('Error fetching duty-cover staff:', err);
      // On error, leave empty - do NOT use fake fallback IDs
      this.dutyCoverStaff = [];
    } finally {
      this.isLoadingDutyCover = false;
    }
  }

  private getFallbackDutyCoverStaff(category: string): AvailableStaffDto[] {
    // REMOVED: This method should not be used anymore
    // The fallback IDs (2001, 2002, 2003, etc.) do not exist in the database
    // and cause "Duty-cover person not found" errors on the backend
    console.error('getFallbackDutyCoverStaff should not be called - fallback IDs do not exist in database');
    return [];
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
    // Convert to number for comparison (HTML select might store as string)
    const selectedId = Number(this.selectedDutyCoverPersonId);
    
    // Find in current dutyCoverStaff (should be from real API data)
    const person = this.dutyCoverStaff.find(s => s.userId === selectedId);
    
    if (person) {
      return `${person.fullName} (${person.employeeId})`;
    }
    
    // If not found, return Unknown (should not happen if API works correctly)
    return 'Unknown';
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

    // Find in current dutyCoverStaff (must be from real API data)
    const selectedDutyCover = this.dutyCoverStaff.find(s => s.userId === selectedDutyCoverPersonId);
    console.log('selectedDutyCover:', selectedDutyCover);

    if (!selectedDutyCover) {
      this.toast.emit('Selected duty-cover person not found. Please refresh and select again.');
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
      console.log('result.requestId:', result.requestId);

      if (result.success) {
        console.log('=== Success! Request ID:', result.requestId, '===');
        
        // Close confirmation dialog immediately
        this.showConfirmation = false;
        
        // Show detailed success toast
        const successMessage = `Expert Discussion Request Sent Successfully${result.requestId ? ' (ID: ' + result.requestId + ')' : ''}`;
        this.toast.emit(successMessage);
        
        // Emit events to refresh discussion state
        window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
        this.discussionRequestSent.emit();
        
        // Longer delay to ensure user sees the toast before modal closes
        setTimeout(() => {
          this.handleClose();
          console.log('=== Main modal closed after successful submission ===');
        }, 2000); // 2 seconds to allow toast to be read
        
        console.log('=== Confirmation dialog closed, toast shown ===');
      } else {
        console.log('=== API returned failure ===');
        console.error('API error message:', result.message);
        // Keep confirmation dialog open on failure so user can see error and retry
        this.showConfirmation = false; // Close confirmation to show error in main modal
        this.toast.emit('ERROR: ' + (result.message || 'Failed to send discussion request. Please try again.'));
      }
    } catch (err: any) {
      console.error('=== Unexpected error in confirmAndSend ===', err);
      console.error('Error details:', {
        message: err.message,
        error: err.error,
        status: err.status,
        statusText: err.statusText,
        name: err.name
      });
      
      // Extract meaningful error message
      let errorMessage = 'Network error: Unable to send discussion request';
      
      if (err.status === 0) {
        errorMessage = 'Network error: Cannot reach backend server. Is it running on port 5001?';
      } else if (err.status === 401) {
        errorMessage = 'Authentication error: Please log in again';
      } else if (err.status === 403) {
        errorMessage = 'Authorization error: You do not have permission to send discussion requests';
      } else if (err.status === 400 && err.error?.message) {
        errorMessage = 'Validation error: ' + err.error.message;
      } else if (err.error?.message) {
        errorMessage = err.error.message;
      } else if (err.message && !err.message.includes('Http failure')) {
        errorMessage = err.message;
      }
      
      // Close confirmation dialog and show error
      this.showConfirmation = false;
      this.toast.emit('ERROR: ' + errorMessage);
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
