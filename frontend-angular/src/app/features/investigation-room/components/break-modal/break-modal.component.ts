import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../../core/services/supabase.service';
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
  @Input() expertDiscussionDisabled: boolean = true;
  @Input() expertDiscussionDisabledReason: string = 'Expert Discussion is currently disabled.';

  @Output() close = new EventEmitter<void>();
  @Output() toast = new EventEmitter<string>();
  @Output() startBioBreak = new EventEmitter<void>();
  @Output() endBioBreak = new EventEmitter<void>();
  @Output() discussionRequestSent = new EventEmitter<void>();

  selectedOption: 'bio' | 'expert' | null = null;
  targetDoctorId: string = '';
  clinicalNotes: string = '';
  availableSpecialists: any[] = [];
  isLoadingSpecialists: boolean = false;
  isSubmitting: boolean = false;

  constructor(private supabase: SupabaseService) {}

  ngOnInit(): void {
    if (this.show) {
      this.fetchSpecialists();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['show'] && this.show) {
      this.fetchSpecialists();
    }
    if (this.expertDiscussionDisabled && this.selectedOption === 'expert') {
      this.selectedOption = null;
    }
  }

  get effectiveDoctorDbId(): number | null {
    if (this.doctorDbId) return Number(this.doctorDbId);
    if (this.loggedInUser?.id && !isNaN(Number(this.loggedInUser.id))) {
      return Number(this.loggedInUser.id);
    }
    return null;
  }

  async fetchSpecialists(): Promise<void> {
    if (!this.effectiveDoctorDbId) return;

    try {
      this.isLoadingSpecialists = true;
      const { data, error } = await this.supabase.client.rpc('get_available_expert_specialists', {
        p_requesting_doctor_id: this.effectiveDoctorDbId,
      });

      if (error) {
        console.error('Error fetching specialists:', error);
        this.availableSpecialists = [];
      } else {
        this.availableSpecialists = Array.isArray(data) ? data : [];
      }
    } catch (err) {
      console.error('Unexpected error fetching specialists:', err);
      this.availableSpecialists = [];
    } finally {
      this.isLoadingSpecialists = false;
    }
  }

  handleClose(): void {
    this.selectedOption = null;
    this.targetDoctorId = '';
    this.clinicalNotes = '';
    this.close.emit();
  }

  async handleSendExpertRequest(e: Event): Promise<void> {
    e.preventDefault();

    if (!this.targetDoctorId) {
      this.toast.emit('Please select a specialist / doctor for consultation.');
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

    const selectedSpecialist = this.availableSpecialists.find(
      (d) => String(d.id) === String(this.targetDoctorId)
    );

    try {
      this.isSubmitting = true;

      const tokenId = this.activeToken ? this.activeToken.id : null;
      const patientId = this.activeToken ? this.activeToken.patient_id : null;

      const { error } = await this.supabase.client.rpc('create_expert_discussion_request', {
        p_from_doctor_id: this.effectiveDoctorDbId,
        p_to_doctor_id: Number(this.targetDoctorId),
        p_from_room_id: this.selectedRoom.id,
        p_token_id: tokenId,
        p_patient_id: patientId,
        p_notes: this.clinicalNotes ? this.clinicalNotes.trim() : null,
      });

      if (error) {
        console.error('Failed to create expert discussion request:', error);
        this.toast.emit(error.message || 'Failed to send discussion request.');
        return;
      }

      const targetName = selectedSpecialist?.name || 'specialist';
      this.toast.emit(`Expert discussion request sent to ${targetName}.`);

      window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      this.discussionRequestSent.emit();
      this.handleClose();
    } catch (err: any) {
      console.error('Unexpected error creating discussion request:', err);
      this.toast.emit(err.message || 'An unexpected error occurred while sending discussion request.');
    } finally {
      this.isSubmitting = false;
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
