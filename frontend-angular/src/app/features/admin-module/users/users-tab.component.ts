import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService, User } from '../services/dashboard.service';

const ROLES = ['Admin', 'Radiologist', 'HOD', 'Receptionist', 'Nurse', 'Technician', 'Others'];

// Role → CSS class (matches screenshot badge colors exactly)
const ROLE_CLASS: Record<string, string> = {
  Admin:        'um-role--admin',
  HOD:          'um-role--hod',
  Radiologist:  'um-role--radiologist',
  Nurse:        'um-role--nurse',
  Receptionist: 'um-role--receptionist',
  Technician:   'um-role--technician',
};

@Component({
  selector: 'app-users-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users-tab.component.html',
  styleUrls: ['./users-tab.component.scss']
})
export class UsersTabComponent implements OnInit {
  users: User[] = [];
  loading = false;
  error   = '';
  showModal  = false;
  editing: User | null = null;
  deletingId: number | string | null = null;
  roles = ROLES;

  form: any = this.emptyForm();

  constructor(private svc: DashboardService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void { this.loadUsers(); }

  async loadUsers(): Promise<void> {
    this.loading = true;
    try {
      this.users = await this.svc.getUsers();
    } catch (e: any) {
      this.error = e?.message || 'Could not load users.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  emptyForm() {
    return {
      employee_id: '', name: '', email: '',
      role: 'Radiologist', customRole: '',
      department: '', phone: '', scanCount: ''
    };
  }

  roleClass(role: string): string { return ROLE_CLASS[role] || 'um-role--default'; }

  scanApplicable(role: string): boolean {
    return role === 'Radiologist' || role === 'HOD';
  }

  openCreate(): void {
    this.editing = null;
    this.form = this.emptyForm();
    this.showModal = true;
  }

  openEdit(user: User): void {
    this.editing = user;
    const isStd = ROLES.includes(user.role);
    this.form = {
      employee_id: user.employee_id || user.id,
      name: user.name, email: user.email || '',
      role: isStd ? user.role : 'Others',
      customRole: isStd ? '' : user.role,
      department: user.department || '',
      phone: user.phone_number || user.phone || '',
      scanCount: user.average_scans_per_day ?? ''
    };
    this.showModal = true;
  }

  saveUser(): void {
    if (!this.form.name.trim()) { alert('Please enter a name.'); return; }
    const finalRole = this.form.role === 'Others' ? this.form.customRole : this.form.role;
    const newUser: User = {
      id: this.editing ? this.editing.id : String(Date.now()),
      employee_id: String(this.form.employee_id),
      name: this.form.name,
      email: this.form.email,
      role: finalRole,
      department: this.form.department,
      phone_number: this.form.phone || '-',
      average_scans_per_day: this.scanApplicable(finalRole)
        ? (this.form.scanCount !== '' ? Number(this.form.scanCount) : null)
        : null
    };
    if (this.editing) {
      this.users = this.users.map(u =>
        String(u.id) === String(this.editing!.id) ? { ...u, ...newUser } : u
      );
    } else {
      this.users = [...this.users, newUser];
    }
    this.showModal = false;
  }

  confirmDelete(): void {
    if (this.deletingId) {
      this.users = this.users.filter(u => String(u.id) !== String(this.deletingId));
      this.deletingId = null;
    }
  }

  get deletingUser(): User | undefined {
    return this.users.find(u => String(u.id) === String(this.deletingId));
  }
}
