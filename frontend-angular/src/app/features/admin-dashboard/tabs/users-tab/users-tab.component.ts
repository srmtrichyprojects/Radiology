import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../../../core/services/user.service';
import { AuthService } from '../../../../core/services/auth.service';

const ROLE_CLASS: Record<string, string> = {
  Radiologist: 'um-role--radiologist',
  Technician: 'um-role--technician',
  Nurse: 'um-role--technician',
  Receptionist: 'um-role--receptionist',
  Administrator: 'um-role--admin',
  Admin: 'um-role--admin',
  HOD: 'um-role--admin',
};

const EMPTY_FORM = {
  id: '',
  name: '',
  email: '',
  role: 'Technician',
  customRole: '',
  department: 'Radiology',
  phone: '',
  scanCount: '' as string | number,
};

@Component({
  selector: 'app-users-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users-tab.component.html',
  styleUrls: ['./users-tab.component.css']
})
export class UsersTabComponent implements OnInit {
  @Input() loggedInUser: any = null;

  users: any[] = [];
  loading: boolean = false;
  error: string = '';

  showModal: boolean = false;
  editingUser: any = null;
  form = { ...EMPTY_FORM };

  deletingId: any = null;

  readonly roleClass = ROLE_CLASS;

  constructor(
    private userService: UserService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  async loadUsers(): Promise<void> {
    try {
      this.loading = true;
      this.error = '';
      const currentUser = this.loggedInUser || this.authService.currentUser;
      const data = await this.userService.getStaffUsers(currentUser);
      this.users = data;
    } catch (err: any) {
      console.error('Failed to load users:', err);
      this.error = err.message || 'Could not load staff list.';
    } finally {
      this.loading = false;
    }
  }

  get currentUser(): any {
    return this.loggedInUser || this.authService.currentUser;
  }

  get canCreate(): boolean {
    const role = this.currentUser?.role;
    return role === 'Admin' || role === 'Administrator' || role === 'HOD';
  }

  isDoctorRole(role: string): boolean {
    return role === 'Radiologist' || role === 'HOD';
  }

  openCreate(): void {
    this.editingUser = null;
    const nextId =
      this.users.length > 0
        ? Math.max(...this.users.map((u) => (typeof u.id === 'number' ? u.id : 0))) + 1
        : 1;

    this.form = {
      ...EMPTY_FORM,
      id: String(nextId),
      department: 'Radiology'
    };
    this.showModal = true;
  }

  openEdit(user: any): void {
    this.editingUser = user;
    const isStandardRole = ['Radiologist', 'HOD', 'Technician', 'Nurse', 'Receptionist', 'Administrator', 'Admin'].includes(
      user.role
    );
    this.form = {
      id: user.employee_id || user.id,
      name: user.name,
      email: user.email || '',
      role: isStandardRole ? user.role : 'Others',
      customRole: isStandardRole ? '' : user.role,
      department: user.department || 'Radiology',
      phone: user.phone_number || user.phone || '',
      scanCount: (user.average_scans_per_day !== undefined && user.average_scans_per_day !== null)
        ? user.average_scans_per_day
        : (user.scanCount !== undefined && user.scanCount !== null ? user.scanCount : ''),
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.editingUser = null;
    this.form = { ...EMPTY_FORM };
  }

  async handleSave(): Promise<void> {
    const rawId = String(this.form.id).trim();
    if (!rawId) {
      alert('Please enter a valid Employee ID.');
      return;
    }
    if (!this.form.name.trim()) {
      alert('Please enter employee name.');
      return;
    }

    const finalRole = this.form.role === 'Others' ? this.form.customRole.trim() : this.form.role;
    if (this.form.role === 'Others' && !finalRole) {
      alert('Please specify the custom role.');
      return;
    }

    const isDoc = this.isDoctorRole(finalRole);
    let parsedScanCount: number | null = null;
    if (isDoc && this.form.scanCount !== '') {
      parsedScanCount = Number(this.form.scanCount) || null;
    }

    try {
      if (this.editingUser) {
        await this.userService.updateStaffUser(
          this.editingUser.id,
          {
            employee_id: rawId,
            name: this.form.name,
            email: this.form.email,
            role: finalRole,
            department: this.form.department,
            phone: this.form.phone,
            phone_number: this.form.phone,
            scanCount: parsedScanCount,
            average_scans_per_day: parsedScanCount,
          },
          this.currentUser
        );
      } else {
        await this.userService.createStaffUser(
          {
            id: isNaN(Number(rawId)) ? rawId : Number(rawId),
            employee_id: `EMP-${rawId}`,
            name: this.form.name,
            email: this.form.email,
            role: finalRole,
            department: this.form.department,
            phone: this.form.phone,
            phone_number: this.form.phone,
            scanCount: parsedScanCount,
            average_scans_per_day: parsedScanCount,
          },
          this.currentUser
        );
      }
      this.closeModal();
      await this.loadUsers();
    } catch (err: any) {
      alert(err.message || 'Failed to save staff user.');
    }
  }

  confirmDelete(user: any): void {
    this.deletingId = user.id;
  }

  async handleDeleteConfirm(): Promise<void> {
    if (!this.deletingId) return;
    try {
      await this.userService.deactivateStaffUser(this.deletingId, this.currentUser);
      this.deletingId = null;
      await this.loadUsers();
    } catch (err: any) {
      alert(err.message || 'Failed to delete user.');
    }
  }

  get deletingUser(): any {
    return this.users.find((u) => String(u.id) === String(this.deletingId));
  }

  getInitials(name?: string): string {
    if (!name) return '??';
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }
}
