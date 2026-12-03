import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DashboardService, User } from '../services/dashboard.service';

const ROLES = ['Radiologist', 'PGStudent', 'Intern', 'UGStudent', 'Nurse', 'Technician', 'Receptionist', 'HOD'];

// Role → Department mapping
const ROLE_DEPARTMENT_MAP: Record<string, string> = {
  'Radiologist': 'Radiology',
  'PGStudent': 'Radiology',
  'Intern': 'Radiology',
  'UGStudent': 'Radiology',
  'Nurse': 'Radiology',
  'Technician': 'Radiology',
  'HOD': 'Radiology',
  'Receptionist': 'Front Desk',
  'Admin': 'IT / Administration'
};

// Role → Display label mapping
const ROLE_DISPLAY_MAP: Record<string, string> = {
  'PGStudent': 'PG',
  'UGStudent': 'UG',
  'Radiologist': 'Radiologist',
  'Intern': 'Intern',
  'Nurse': 'Nurse',
  'Technician': 'Technician',
  'Receptionist': 'Receptionist',
  'HOD': 'HOD',
  'Admin': 'Admin'
};

// Role → CSS class (matches screenshot badge colors exactly)
const ROLE_CLASS: Record<string, string> = {
  Admin:        'um-role--admin',
  HOD:          'um-role--hod',
  Radiologist:  'um-role--radiologist',
  PGStudent:    'um-role--radiologist',
  UGStudent:    'um-role--radiologist',
  Intern:       'um-role--radiologist',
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
  saving = false;
  deleting = false;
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
      department: 'Radiology', phone: '', scanCount: ''
    };
  }

  roleClass(role: string): string { return ROLE_CLASS[role] || 'um-role--default'; }

  roleDisplayName(role: string): string { return ROLE_DISPLAY_MAP[role] || role; }

  scanApplicable(role: string): boolean {
    return role === 'Radiologist' || role === 'HOD';
  }

  onRoleChange(): void {
    // Automatically assign department based on role
    const department = ROLE_DEPARTMENT_MAP[this.form.role];
    if (department) {
      this.form.department = department;
    }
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
      department: user.department || ROLE_DEPARTMENT_MAP[user.role] || '',
      phone: user.phone_number || user.phone || '',
      scanCount: user.average_scans_per_day ?? ''
    };
    this.showModal = true;
  }

  async saveUser(): Promise<void> {
    if (!this.form.name.trim()) { 
      alert('Please enter a name.'); 
      return; 
    }
    
    const finalRole = this.form.role === 'Others' ? this.form.customRole : this.form.role;
    
    if (this.editing) {
      // Edit mode: Call backend API
      this.saving = true;
      this.error = '';
      
      try {
        const updates: Partial<User> = {
          name: this.form.name.trim(),
          email: this.form.email.trim(),
          role: finalRole,
          department: this.form.department,
          phone_number: this.form.phone || '-',
          average_scans_per_day: this.scanApplicable(finalRole)
            ? (this.form.scanCount !== '' ? Number(this.form.scanCount) : null)
            : null
        };
        
        await this.svc.updateUser(Number(this.editing.id), updates);
        
        // Refresh table from backend
        await this.loadUsers();
        
        this.showModal = false;
        this.editing = null;
      } catch (e: any) {
        this.error = e?.message || 'Failed to update user.';
        alert(this.error);
      } finally {
        this.saving = false;
        this.cdr.detectChanges();
      }
    } else {
      // Create mode: Keep existing behavior (local only for now)
      const newUser: User = {
        id: String(Date.now()),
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
      this.users = [...this.users, newUser];
      this.showModal = false;
    }
  }

  async confirmDelete(): Promise<void> {
    if (!this.deletingId) return;
    
    this.deleting = true;
    this.error = '';
    
    try {
      await this.svc.deleteUser(Number(this.deletingId));
      
      // Refresh table from backend
      await this.loadUsers();
      
      this.deletingId = null;
    } catch (e: any) {
      this.error = e?.message || 'Failed to delete user.';
      alert(this.error);
    } finally {
      this.deleting = false;
      this.cdr.detectChanges();
    }
  }

  get deletingUser(): User | undefined {
    return this.users.find(u => String(u.id) === String(this.deletingId));
  }
}
