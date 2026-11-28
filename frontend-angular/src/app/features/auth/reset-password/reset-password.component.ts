import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './reset-password.component.html',
  styleUrls: ['../login/login.component.css', '../forgot-password/forgot-password.component.css', './reset-password.component.css'],
})
export class ResetPasswordComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  password = '';
  confirmPassword = '';
  showPassword = false;
  showConfirmPassword = false;
  error = '';
  successMsg = '';
  loading = false;

  getStrength(): { label: string; color: string; width: string } {
    const pass = this.password;
    if (pass.length === 0) return { label: '', color: 'transparent', width: '0%' };
    if (pass.length < 6) return { label: 'Weak', color: '#ef4444', width: '33.33%' };

    let score = 0;
    if (pass.length >= 8) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    if (score < 2) return { label: 'Weak', color: '#ef4444', width: '33.33%' };
    if (score < 4) return { label: 'Medium', color: '#f59e0b', width: '66.66%' };
    return { label: 'Strong', color: '#10b981', width: '100%' };
  }

  async onSubmit(): Promise<void> {
    this.error = '';
    this.successMsg = '';

    if (!this.password || !this.confirmPassword) {
      this.error = 'Please fill in all fields.';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error = 'Passwords do not match.';
      return;
    }
    if (this.password.length < 6) {
      this.error = 'Password must be at least 6 characters long.';
      return;
    }

    this.loading = true;
    try {
      const res = await this.authService.updatePassword(this.password);
      if (res.success) {
        this.successMsg = 'Password updated successfully! Redirecting to login...';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 1800);
      } else {
        this.error = res.message || 'Failed to update password.';
      }
    } catch (err: any) {
      this.error = err.message || 'An unexpected error occurred.';
    } finally {
      this.loading = false;
    }
  }
}
