import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WorkLogService, WorkLogDto } from '../../../core/services/worklog.service';
import * as XLSX from 'xlsx';

export interface WorklogRow {
  date: string;
  doctorId: string;
  doctorName: string;
  loginTime: string;
  logoutTime: string;   // 'Active' or time string
  workingMinutes: number;
  patientsHandled: number;
}

export type AuditActionType = 'Bio Break Ended' | 'Bio Break Started' | 'Expert Consultation' | 'Room Reassignment';

export interface AuditRow {
  date: string;
  time: string;
  action: AuditActionType;
  doctorName: string;
  doctorId: string;
  room: string;
  caseToken: string;
  targetSpecialist: string;
  notes: string;
}

@Component({
  selector: 'app-worklog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './worklog.component.html',
  styleUrls: ['./worklog.component.scss']
})
export class WorklogComponent implements OnInit {
  private workLogService = inject(WorkLogService);

  activeTab: 'duty' | 'audit' = 'duty';
  isLoadingWorkLogs: boolean = false;

  // ── Staff Duty Log state ───────────────────────────────────────────────────
  selectedDoctor = 'all';
  fromDate = '';
  toDate = '';

  allRows: WorklogRow[] = [];

  readonly doctorOptions: { id: string; name: string }[] = [
    { id: 'all',       name: 'All Doctors'  },
    { id: 'EMP-REC',   name: 'Kavita'       },
    { id: 'EMP-HOD',   name: 'HOD'          },
    { id: 'EMP-RAD',   name: 'Pradeep'      },
    { id: 'EMP-ADMIN', name: 'Admin User'   },
  ];

  ngOnInit(): void {
    this.loadWorkLogs();
  }

  async loadWorkLogs(): Promise<void> {
    try {
      this.isLoadingWorkLogs = true;
      const data = await this.workLogService.getStaffDutyLogs(this.selectedDoctor);
      
      // Convert API data to component format
      this.allRows = data.map(dto => ({
        date: dto.date,
        doctorId: dto.doctorId,
        doctorName: dto.doctorName,
        loginTime: dto.loginTime,
        logoutTime: dto.logoutTime,
        workingMinutes: dto.workingMinutes,
        patientsHandled: dto.patientsHandled
      }));
    } catch (error) {
      console.error('Error loading work logs:', error);
      this.allRows = [];
    } finally {
      this.isLoadingWorkLogs = false;
    }
  }

  get filteredRows(): WorklogRow[] {
    return this.allRows.filter(r => {
      const matchDoctor = this.selectedDoctor === 'all' || r.doctorId === this.selectedDoctor;
      return matchDoctor;
    });
  }

  get totalWorkingHours(): string {
    const mins = this.filteredRows.reduce((s, r) => s + r.workingMinutes, 0);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    return m === 0 ? `${h} hrs` : `${h}h ${m}m`;
  }

  get patientsTreated(): number {
    return this.filteredRows.reduce((s, r) => s + r.patientsHandled, 0);
  }

  get emergencyCases(): number { return 0; }
  get avgScanTime(): string { return '0 min'; }

  formatWorking(mins: number): string {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  }

  exportToExcel(): void {
    try {
      // Check if there's data to export
      if (!this.filteredRows || this.filteredRows.length === 0) {
        alert('No data available to export. Please ensure WorkLog records exist in the database.');
        return;
      }

      // Prepare data for Excel export matching template structure
      const excelData = this.filteredRows.map(row => ({
        'Date': row.date,
        'Doctor ID': row.doctorId,
        'Doctor Name': row.doctorName,
        'Login Time': row.loginTime,
        'Logout Time': row.logoutTime,
        'Working Hours': this.formatWorking(row.workingMinutes),
        'Patients Handled': row.patientsHandled
      }));

      // Create worksheet
      const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(excelData);

      // Set column widths to match template
      const columnWidths = [
        { wch: 12 },  // Date
        { wch: 15 },  // Doctor ID
        { wch: 20 },  // Doctor Name
        { wch: 12 },  // Login Time
        { wch: 12 },  // Logout Time
        { wch: 15 },  // Working Hours
        { wch: 18 }   // Patients Handled
      ];
      worksheet['!cols'] = columnWidths;

      // Create workbook
      const workbook: XLSX.WorkBook = {
        Sheets: { 'WorkLog': worksheet },
        SheetNames: ['WorkLog']
      };

      // Generate filename with current date
      const today = new Date();
      const dateStr = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
      const filename = `WorkLog_Report_${dateStr}.xlsx`;

      // Export file
      XLSX.writeFile(workbook, filename);

      console.log(`Successfully exported ${this.filteredRows.length} WorkLog records to ${filename}`);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export WorkLog data. Please try again or contact support.');
    }
  }

  setTab(tab: 'duty' | 'audit'): void {
    this.activeTab = tab;
  }

  // ── Audit Trail state ──────────────────────────────────────────────────────
  auditDoctorFilter  = 'all';
  auditCategoryFilter = 'all';
  auditSearch = '';

  readonly auditDoctorOptions = [
    { id: 'all',     name: 'All Doctors (8)' },
    { id: 'EMP-RAD', name: 'Pradeep'         },
  ];

  readonly auditCategoryOptions = [
    { id: 'all',          name: 'All Action Types'      },
    { id: 'bio-break',    name: 'Bio Break'              },
    { id: 'consultation', name: 'Expert Consultation'    },
    { id: 'reassignment', name: 'Room Reassignment'      },
  ];

  readonly allAuditRows: AuditRow[] = [
    { date: '24 Nov 2026', time: '01:29 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '24 Nov 2026', time: '01:28 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '29 Oct 2026', time: '02:17 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '25 Oct 2026', time: '02:17 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '28 Oct 2026', time: '02:12 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '28 Oct 2026', time: '02:12 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '28 Oct 2026', time: '11:35 AM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '28 Oct 2026', time: '11:14 AM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '27 Oct 2026', time: '03:45 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '27 Oct 2026', time: '03:30 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '26 Oct 2026', time: '01:00 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '26 Oct 2026', time: '12:45 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '25 Oct 2026', time: '10:20 AM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '25 Oct 2026', time: '10:05 AM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '24 Oct 2026', time: '04:55 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '24 Oct 2026', time: '04:40 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '23 Oct 2026', time: '02:30 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '23 Oct 2026', time: '02:15 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '22 Oct 2026', time: '11:50 AM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '22 Oct 2026', time: '11:35 AM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '21 Oct 2026', time: '03:10 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '21 Oct 2026', time: '02:55 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
    { date: '20 Oct 2026', time: '01:25 PM', action: 'Bio Break Ended',   doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Radiologist confirmed their return to active scanning.' },
    { date: '20 Oct 2026', time: '01:10 PM', action: 'Bio Break Started', doctorName: 'Pradeep', doctorId: 'EMP-RAD', room: 'X-Ray Room 1', caseToken: '–', targetSpecialist: '–', notes: 'Doctor started a break. Return confirmation is required.' },
  ];

  get filteredAuditRows(): AuditRow[] {
    const kw = this.auditSearch.toLowerCase().trim();
    return this.allAuditRows.filter(r => {
      const matchDoctor   = this.auditDoctorFilter === 'all' || r.doctorId === this.auditDoctorFilter;
      const matchCategory = this.auditCategoryFilter === 'all'
        || (this.auditCategoryFilter === 'bio-break'    && r.action.startsWith('Bio Break'))
        || (this.auditCategoryFilter === 'consultation' && r.action === 'Expert Consultation')
        || (this.auditCategoryFilter === 'reassignment' && r.action === 'Room Reassignment');
      const matchSearch   = !kw
        || r.caseToken.toLowerCase().includes(kw)
        || r.room.toLowerCase().includes(kw)
        || r.doctorName.toLowerCase().includes(kw)
        || r.notes.toLowerCase().includes(kw);
      return matchDoctor && matchCategory && matchSearch;
    });
  }

  get totalRecordedEvents(): number { return this.filteredAuditRows.length; }

  get bioBreaks(): number {
    return this.filteredAuditRows.filter(r => r.action === 'Bio Break Started').length;
  }

  get expertConsultations(): number {
    return this.filteredAuditRows.filter(r => r.action === 'Expert Consultation').length;
  }

  get roomReassignments(): number {
    return this.filteredAuditRows.filter(r => r.action === 'Room Reassignment').length;
  }

  actionBadgeClass(action: AuditActionType): string {
    switch (action) {
      case 'Bio Break Ended':   return 'audit-badge-ended';
      case 'Bio Break Started': return 'audit-badge-started';
      case 'Expert Consultation': return 'audit-badge-consult';
      case 'Room Reassignment':   return 'audit-badge-room';
      default: return '';
    }
  }
}
