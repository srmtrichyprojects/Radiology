import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserService } from '../../../../core/services/user.service';
import { AuthService } from '../../../../core/services/auth.service';

const ROLE_CLASS: Record<string, string> = {
  Radiologist: 'um-role--radiologist',
  HOD: 'um-role--hod',
  Technician: 'um-role--technician',
  Nurse: 'um-role--nurse',
  Receptionist: 'um-role--receptionist',
  Administrator: 'um-role--admin',
  Admin: 'um-role--admin',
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
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-management.component.html',
  styleUrls: ['./user-management.component.css']
})
export class UserManagementComponent implements OnInit {
  private userService = inject(UserService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  users: any[] = [];
  loading: boolean = false;
  error: string = '';

  showModal: boolean = false;
  editingUser: any = null;
  form = { ...EMPTY_FORM };

  deletingUser: any = null;

  readonly roleClass = ROLE_CLASS;

  get currentUser(): any {
    return this.authService.currentUser || { role: 'HOD', id: 102, employee_id: 'EMP-HOD' };
  }

  ngOnInit(): void {
    this.loadUsers();
  }

  async loadUsers(): Promise<void> {
    try {
      this.loading = true;
      this.error = '';
      this.cdr.markForCheck();

      const data = await this.userService.getStaffUsers(this.currentUser);
      // HOD view: Non-Admin staff (Radiologists, Technicians, Receptionists, Nurses, HOD)
      this.users = (data || []).filter((u: any) => u.role !== 'Admin' && u.role !== 'Administrator');
    } catch (err: any) {
      console.error('Failed to load users for HOD:', err);
      this.error = err.message || 'Could not load staff list.';
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  formatId(user: any): string {
    if (user.employee_id) return user.employee_id;
    const stringId = String(user.id);
    const isPureNumber = !isNaN(stringId as any) && !isNaN(parseFloat(stringId));
    return isPureNumber ? `EMP-${stringId.padStart(3, '0')}` : stringId;
  }

  isAverageScansApplicable(role?: string): boolean {
    return role === 'Radiologist' || role === 'HOD';
  }

  openEdit(user: any): void {
    this.editingUser = user;
    const isStandardRole = ['Radiologist', 'HOD', 'Technician', 'Nurse', 'Receptionist', 'Administrator'].includes(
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
      scanCount:
        user.average_scans_per_day !== undefined && user.average_scans_per_day !== null
          ? user.average_scans_per_day
          : user.scanCount !== undefined && user.scanCount !== null
          ? user.scanCount
          : '',
    };
    this.showModal = true;
    this.cdr.markForCheck();
  }

  closeModal(): void {
    this.showModal = false;
    this.editingUser = null;
    this.form = { ...EMPTY_FORM };
    this.cdr.markForCheck();
  }

  async handleSave(): Promise<void> {
    const rawId = String(this.form.id).trim();
    if (!rawId) {
      alert('Please enter a valid Employee ID.');
      return;
    }

    if (!this.form.name.trim()) {
      alert('Please enter an employee name.');
      return;
    }

    const finalRole = this.form.role === 'Others' ? this.form.customRole.trim() : this.form.role;
    if (this.form.role === 'Others' && !finalRole) {
      alert('Please specify the custom role.');
      return;
    }

    if (finalRole === 'Admin' || finalRole === 'Administrator') {
      alert('HOD does not have permission to assign Admin privileges.');
      return;
    }

    const isDoc = this.isAverageScansApplicable(finalRole);
    let parsedScanCount: number | null = null;
    if (isDoc) {
      const rawScan = this.form.scanCount;
      if (rawScan !== '' && rawScan !== null && rawScan !== undefined) {
        const num = Number(rawScan);
        if (isNaN(num) || !Number.isInteger(num) || num < 0) {
          alert('Average Scans / Day must be a valid non-negative integer.');
          return;
        }
        parsedScanCount = num;
      }
    }

    try {
      if (this.editingUser) {
        await this.userService.updateStaffUser(
          this.editingUser.id,
          {
            name: this.form.name.trim(),
            email: this.form.email.trim(),
            role: finalRole,
            department: this.form.department.trim(),
            phone: this.form.phone.trim(),
            phone_number: this.form.phone.trim(),
            scanCount: parsedScanCount,
            average_scans_per_day: parsedScanCount,
          },
          this.currentUser
        );
      }
      this.closeModal();
      await this.loadUsers();
    } catch (err: any) {
      console.error('Failed to update employee:', err);
      alert(err.message || 'Failed to update employee.');
    }
  }

  confirmDelete(user: any): void {
    if (this.currentUser) {
      if (
        (this.currentUser.id && String(this.currentUser.id) === String(user.id)) ||
        (this.currentUser.employee_id && String(this.currentUser.employee_id) === String(user.employee_id))
      ) {
        alert('You cannot delete your own logged-in HOD account.');
        return;
      }
    }
    this.deletingUser = user;
    this.cdr.markForCheck();
  }

  cancelDelete(): void {
    this.deletingUser = null;
    this.cdr.markForCheck();
  }

  async handleDelete(): Promise<void> {
    if (!this.deletingUser) return;

    try {
      await this.userService.deactivateStaffUser(this.deletingUser.id, this.currentUser);
      this.deletingUser = null;
      await this.loadUsers();
    } catch (err: any) {
      console.error('Failed to deactivate employee:', err);
      alert(err.message || 'Failed to delete employee.');
    }
  }
}
