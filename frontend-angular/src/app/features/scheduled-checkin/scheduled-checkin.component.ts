import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { TokenService } from '../../core/services/token.service';
import { Token } from '../../core/models';

@Component({
  selector: 'app-scheduled-checkin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './scheduled-checkin.component.html',
  styleUrl: './scheduled-checkin.component.css',
})
export class ScheduledCheckInComponent implements OnInit, OnDestroy {
  private supabase = inject(SupabaseService).client;
  private tokenService = inject(TokenService);

  todayStr = this.getTodayDateString();
  selectedDate = this.getTodayDateString();
  searchQuery = '';
  loading = true;
  error: string | null = null;
  checkingInId: any = null;
  toastMessage: string | null = null;

  scheduledTokens: Token[] = [];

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

  formatModality(token: Token): string {
    const raw = ((token.rooms as any)?.modality || token.modality_id || token.modalityId || '').toLowerCase().trim();
    if (raw === 'mri') return 'MRI';
    if (raw === 'ct') return 'CT';
    if (raw === 'ultrasound' || raw === 'usg') return 'Ultrasound';
    if (raw === 'xray' || raw === 'x-ray') return 'X-Ray';
    if (raw === 'mammogram' || raw === 'mammo') return 'Mammogram';
    if (raw === 'doppler') return 'Doppler';
    return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '—';
  }

  async fetchScheduledTokens(): Promise<void> {
    try {
      this.loading = true;
      this.error = null;

      try {
        const { data, error } = await this.supabase
          .from('tokens')
          .select(`
            id,
            token_number,
            patient_id,
            room_id,
            machine_id,
            modality_id,
            protocol_id,
            priority,
            status,
            scheduled_date,
            sequence_date,
            created_at,
            patients (
              id,
              name,
              uhid,
              age,
              gender,
              mobile
            ),
            rooms (
              id,
              name,
              modality
            ),
            protocols (
              id,
              name,
              duration
            )
          `)
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data) && data.length > 0) {
          this.scheduledTokens = data.filter(
            (t: any) =>
              t.status === 'scheduled' ||
              (t.priority === 'P4' && t.status !== 'completed' && t.status !== 'no-show')
          ) as unknown as Token[];
          return;
        }
      } catch (e) {
        console.warn('Supabase scheduled fetch fallback:', e);
      }

      // Fallback from TokenService
      const allTokens = this.tokenService.getAllTokens();
      this.scheduledTokens = allTokens.filter(
        (t) =>
          t.status === 'scheduled' ||
          (t.priority === 'P4' && t.status !== 'completed' && t.status !== 'no-show')
      );
    } catch (err: any) {
      this.error = err.message || 'Unable to load scheduled bookings.';
    } finally {
      this.loading = false;
    }
  }

  get filteredTokens(): Token[] {
    let list = this.scheduledTokens;

    if (this.selectedDate) {
      list = list.filter((t) => {
        const sDate = t.scheduled_date || t.sequence_date;
        return sDate === this.selectedDate;
      });
    }

    if (this.searchQuery.trim()) {
      const q = this.searchQuery.trim().toLowerCase();
      list = list.filter((t) => {
        const pat = t.patient || t.patients;
        const name = (pat?.name || '').toLowerCase();
        const uhid = (pat?.uhid || '').toLowerCase();
        const tok = (t.token_number || t.tokenNumber || String(t.id)).toLowerCase();
        return name.includes(q) || uhid.includes(q) || tok.includes(q);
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

  isFutureDate(token: Token): boolean {
    const sDate = token.scheduled_date || token.sequence_date;
    return !!(sDate && sDate > this.todayStr);
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    setTimeout(() => {
      this.toastMessage = null;
    }, 4000);
  }

  async onCheckIn(token: Token): Promise<void> {
    if (!token || this.checkingInId) return;

    const tokenScheduledDate = token.scheduled_date || token.sequence_date;
    if (tokenScheduledDate && tokenScheduledDate > this.todayStr) {
      alert(
        `Cannot check in: this appointment is scheduled for ${this.formatDisplayDate(
          tokenScheduledDate
        )}. Only bookings scheduled for today can be checked into the active queue.`
      );
      return;
    }

    this.checkingInId = token.id;

    try {
      const nowIso = new Date().toISOString();
      try {
        await this.supabase.rpc('checkin_scheduled_token', {
          p_token_id: token.id,
        });
      } catch (rpcErr) {
        await this.supabase
          .from('tokens')
          .update({
            status: 'waiting',
            queue_entered_at: nowIso,
          })
          .eq('id', token.id);
      }

      this.tokenService.updateToken(token.id, {
        status: 'waiting',
      });

      const pat = token.patient || token.patients;
      const tokName = token.token_number || token.tokenNumber || String(token.id);
      this.showToast(`Patient ${pat?.name || 'Patient'} (${tokName}) checked in successfully.`);

      this.fetchScheduledTokens();
    } catch (err: any) {
      console.error('Check-in error:', err);
      alert('Failed to check in appointment.');
    } finally {
      this.checkingInId = null;
    }
  }

  getRoomName(tok: any): string {
    const rm = tok?.rooms || tok?.room;
    if (Array.isArray(rm) && rm.length > 0) return rm[0].name;
    if (rm && typeof rm === 'object' && rm.name) return rm.name;
    return tok?.roomId || tok?.room_id || 'Room 101';
  }
}
