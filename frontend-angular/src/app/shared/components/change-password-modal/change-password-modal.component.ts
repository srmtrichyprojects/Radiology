import { Component, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { resolveApiUrl } from '../../../core/services/api-url.helper';

@Component({
  selector: 'app-change-password-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password-modal.component.html',
  styleUrl: './change-password-modal.component.css',
})
export class ChangePasswordModalComponent {
  private http = inject(HttpClient);

  @Output() close = new EventEmitter<void>();

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  loading = false;
  errorMessage: string | null = null;
  successMessage: string | null = null;

  validationErrors: {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } = {};

  onTogglePasswordVisibility(field: 'current' | 'new' | 'confirm'): void {
    if (field === 'current') {
      this.showCurrentPassword = !this.showCurrentPassword;
    } else if (field === 'new') {
      this.showNewPassword = !this.showNewPassword;
    } else if (field === 'confirm') {
      this.showConfirmPassword = !this.showConfirmPassword;
    }
  }

  validateForm(): boolean {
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

  async onSubmit(): Promise<void> {
    this.errorMessage = null;
    this.successMessage = null;

    if (!this.validateForm()) {
      return;
    }

    this.loading = true;

    try {
      const apiUrl = resolveApiUrl();
      const response = await this.http.post<any>(`${apiUrl}/auth/change-password`, {
        currentPassword: this.currentPassword,
        newPassword: this.newPassword,
        confirmPassword: this.confirmPassword,
      }).toPromise();

      if (response && response.success) {
        this.successMessage = response.message || 'Password changed successfully!';
        // Clear form
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        this.validationErrors = {};
        
        // Close modal after 2 seconds
        setTimeout(() => {
          this.onClose();
        }, 2000);
      } else {
        this.errorMessage = response?.message || 'Failed to change password. Please try again.';
      }
    } catch (error: any) {
      console.error('Error changing password:', error);
      this.errorMessage = error.error?.message || error.message || 'An error occurred. Please try again.';
    } finally {
      this.loading = false;
    }
  }

  onClose(): void {
    this.close.emit();
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.onClose();
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.onClose();
    }
  }
}
