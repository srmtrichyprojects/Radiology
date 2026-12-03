import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { resolveApiUrl } from '../../core/services/api-url.helper';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private http = inject(HttpClient);

  fullUserProfile: any = null;
  loading = false;

  // Change Password Form
  showChangePasswordSection = false;
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;
  passwordLoading = false;
  passwordErrorMessage: string | null = null;
  passwordSuccessMessage: string | null = null;

  validationErrors: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } = {};

  ngOnInit(): void {
    this.loadUserProfile();
  }

  private async loadUserProfile(): Promise<void> {
    this.loading = true;
    try {
      const apiUrl = resolveApiUrl();
      const response = await this.http.get<any>(`${apiUrl}/auth/me`).toPromise();
      
      if (response && response.success && response.data) {
        this.fullUserProfile = response.data;
      } else {
        // Fallback to localStorage
        const user = this.authService.currentUser;
        this.fullUserProfile = user;
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      // Fallback to localStorage
      const user = this.authService.currentUser;
      this.fullUserProfile = user;
    } finally {
      this.loading = false;
    }
  }

  getUserInitials(): string {
    const name = this.fullUserProfile?.name || '';
    if (!name) return '??';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  getDisplayValue(value: any): string {
    if (value === null || value === undefined || value === '') {
      return 'Not provided';
    }
    return String(value);
  }

  onBack(): void {
    // Navigate back to previous page or landing page
    const role = this.fullUserProfile?.role;
    if (role === 'Admin' || role === 'Administrator') {
      this.router.navigate(['/admin-dashboard']);
    } else if (role === 'HOD') {
      this.router.navigate(['/investigation-room']);
    } else if (role === 'Radiologist') {
      this.router.navigate(['/investigation-room']);
    } else if (role === 'Receptionist') {
      this.router.navigate(['/opd-booking']);
    } else {
      // Generic fallback
      window.history.back();
    }
  }

  toggleChangePasswordSection(): void {
    this.showChangePasswordSection = !this.showChangePasswordSection;
    if (this.showChangePasswordSection) {
      // Reset form when opening
      this.resetPasswordForm();
    }
  }

  onTogglePasswordVisibility(field: 'current' | 'new' | 'confirm'): void {
    if (field === 'current') {
      this.showCurrentPassword = !this.showCurrentPassword;
    } else if (field === 'new') {
      this.showNewPassword = !this.showNewPassword;
    } else if (field === 'confirm') {
      this.showConfirmPassword = !this.showConfirmPassword;
    }
  }

  validatePasswordForm(): boolean {
    this.validationErrors = {};
    let isValid = true;

    if (!this.currentPassword || this.currentPassword.trim().length === 0) {
      this.validationErrors.currentPassword = 'Current password is required';
      isValid = false;
    }

    if (!this.newPassword || this.newPassword.trim().length === 0) {
      this.validationErrors.newPassword = 'New password is required';
      isValid = false;
    } else if (this.newPassword.length < 6) {
      this.validationErrors.newPassword = 'Password must be at least 6 characters long';
      isValid = false;
    } else if (this.newPassword === this.currentPassword) {
      this.validationErrors.newPassword = 'New password must be different from current password';
      isValid = false;
    }

    if (!this.confirmPassword || this.confirmPassword.trim().length === 0) {
      this.validationErrors.confirmPassword = 'Please confirm your new password';
      isValid = false;
    } else if (this.newPassword !== this.confirmPassword) {
      this.validationErrors.confirmPassword = 'Passwords do not match';
      isValid = false;
    }

    return isValid;
  }

  async onSubmitPasswordChange(): Promise<void> {
    this.passwordErrorMessage = null;
    this.passwordSuccessMessage = null;

    if (!this.validatePasswordForm()) {
      return;
    }

    this.passwordLoading = true;

    try {
      const apiUrl = resolveApiUrl();
      const response = await this.http.post<any>(`${apiUrl}/auth/change-password`, {
        currentPassword: this.currentPassword,
        newPassword: this.newPassword,
        confirmPassword: this.confirmPassword,
      }).toPromise();

      if (response && response.success) {
        this.passwordSuccessMessage = response.message || 'Password changed successfully!';
        this.resetPasswordForm();
        
        // Auto-hide success message and collapse section after 3 seconds
        setTimeout(() => {
          this.passwordSuccessMessage = null;
          this.showChangePasswordSection = false;
        }, 3000);
      } else {
        this.passwordErrorMessage = response?.message || 'Failed to change password. Please try again.';
      }
    } catch (error: any) {
      console.error('Error changing password:', error);
      this.passwordErrorMessage = error.error?.message || error.message || 'An error occurred. Please try again.';
    } finally {
      this.passwordLoading = false;
    }
  }

  private resetPasswordForm(): void {
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.showCurrentPassword = false;
    this.showNewPassword = false;
    this.showConfirmPassword = false;
    this.validationErrors = {};
    this.passwordErrorMessage = null;
    this.passwordSuccessMessage = null;
  }
}
