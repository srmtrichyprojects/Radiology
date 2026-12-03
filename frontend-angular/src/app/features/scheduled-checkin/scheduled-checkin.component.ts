import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { TokenService } from '../../core/services/token.service';
import { Token } from '../../core/models';
import { resolveApiUrl } from '../../core/services/api-url.helper';

interface ScheduledAppointment {
  id: string;
  tokenNumber: string;
  patient: {
    id: number;
    name: string;
    uhid: string;
  };
  scheduledDate: string;
  doctor: string;
  protocol: string;
  room: string;
  priority: string;
  status: string;
}

@Component({
  selector: 'app-scheduled-checkin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './scheduled-checkin.component.html',
  styleUrl: './scheduled-checkin.component.css',
})
export class ScheduledCheckInComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private tokenService = inject(TokenService);

  todayStr = this.getTodayDateString();
  selectedDate = this.getTodayDateString();
  searchQuery = '';
  loading = true;
  error: string | null = null;
  checkingInId: any = null;
  toastMessage: string | null = null;

  scheduledAppointments: ScheduledAppointment[] = [];

  ngOnInit(): void {
    this.fetchScheduledTokens();
  }

  ngOnDestroy(): void {}

  private getTodayDateString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  formatDisplayDate(dateStr?: string): string {
    if (!dateStr) return '—';
    try {
      const [year, month, day] = dateStr.split('-');
      return `${day}-${month}-${year}`;
    } catch (e) {
      return dateStr;
    }
  }

  async fetchScheduledTokens(): Promise<void> {
    try {
      this.loading = true;
      this.error = null;

      const apiUrl = resolveApiUrl();
      const response = await this.http.get<any>(
        `${apiUrl}/tokens/scheduled`
      ).toPromise();

      if (response && response.success && Array.isArray(response.data)) {
        // Map backend TokenDto to our ScheduledAppointment interface
        this.scheduledAppointments = response.data.map((token: any) => ({
          id: token.id,
          tokenNumber: token.tokenNumber || token.token_number,
          patient: {
            id: token.patient?.id || token.patientId || token.patient_id,
            name: token.patient?.name || token.patients?.name || 'Unknown Patient',
            uhid: token.patient?.uhid || token.patients?.uhid || '—',
          },
          scheduledDate: token.scheduledDate || token.scheduled_date || token.sequenceDate || token.sequence_date,
          doctor: token.doctorName || token.rooms?.radiologist || token.room?.radiologist || '—',
          protocol: token.protocol?.name || token.protocols?.name || token.protocolId || token.protocol_id || '—',
          room: token.room?.name || token.rooms?.name || 'Room 101',
          priority: token.priority || 'P3',
          status: token.status || 'scheduled',
        }));
      } else {
        this.scheduledAppointments = [];
      }
    } catch (err: any) {
      console.error('Error fetching scheduled appointments:', err);
      this.error = err.error?.message || err.message || 'Unable to load scheduled bookings.';
      this.scheduledAppointments = [];
    } finally {
      this.loading = false;
    }
  }

  get filteredAppointments(): ScheduledAppointment[] {
    let list = this.scheduledAppointments;

    // Filter by selected date
    if (this.selectedDate) {
      list = list.filter((apt) => apt.scheduledDate === this.selectedDate);
    }

    // Filter by search query
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.trim().toLowerCase();
      list = list.filter((apt) => {
        const name = (apt.patient.name || '').toLowerCase();
        const uhid = (apt.patient.uhid || '').toLowerCase();
        const patientId = String(apt.patient.id || '').toLowerCase();
        const tokenNum = (apt.tokenNumber || '').toLowerCase();
        return (
          name.includes(q) ||
          uhid.includes(q) ||
          patientId.includes(q) ||
          tokenNum.includes(q)
        );
      });
    }

    return list;
  }

  onDateChange(): void {
    // Reactivity handled by filteredTokens getter
  }

  openDatePicker(inputEl: HTMLInputElement): void {
    if (typeof inputEl.showPicker === 'function') {
      inputEl.showPicker();
    } else {
      inputEl.focus();
    }
  }

  isFutureDate(appointment: ScheduledAppointment): boolean {
    return !!(appointment.scheduledDate && appointment.scheduledDate > this.todayStr);
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    setTimeout(() => {
      this.toastMessage = null;
    }, 4000);
  }

  async onCheckIn(appointment: ScheduledAppointment): Promise<void> {
    if (!appointment || this.checkingInId) return;

    if (appointment.scheduledDate && appointment.scheduledDate > this.todayStr) {
      alert(
        `Cannot check in: this appointment is scheduled for ${this.formatDisplayDate(
          appointment.scheduledDate
        )}. Only bookings scheduled for today can be checked into the active queue.`
      );
      return;
    }

    this.checkingInId = appointment.id;

    try {
      const apiUrl = resolveApiUrl();
      const response = await this.http.post<any>(
        `${apiUrl}/tokens/${appointment.id}/checkin`,
        {}
      ).toPromise();

      if (response && response.success) {
        this.showToast(
          `Patient ${appointment.patient.name} (${appointment.tokenNumber}) checked in successfully.`
        );
        this.fetchScheduledTokens();
      } else {
        throw new Error(response?.message || 'Check-in failed');
      }
    } catch (err: any) {
      console.error('Check-in error:', err);
      alert(err.error?.message || err.message || 'Failed to check in appointment.');
    } finally {
      this.checkingInId = null;
    }
  }
}
