import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['../login/login.component.css', './forgot-password.component.css'],
})
export class ForgotPasswordComponent {
  private authService = inject(AuthService);

  email = '';
  error = '';
  successMsg = '';
  loading = false;

  async onSubmit(): Promise<void> {
    this.error = '';
    this.successMsg = '';

    const trimmed = this.email.trim();
    if (!trimmed) {
      this.error = 'Please enter your email address.';
      return;
    }

    this.loading = true;
    try {
      const res = await this.authService.resetPasswordForEmail(trimmed);
      if (res.success) {
        this.successMsg = res.message || 'A password reset link has been sent to your email.';
      } else {
        this.error = res.message || 'Failed to send password reset email.';
      }
    } catch (err: any) {
      this.error = err.message || 'An unexpected error occurred.';
    } finally {
      this.loading = false;
    }
  }
}
