import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['../login/login.component.css', './forgot-password.component.css'],
})
export class ForgotPasswordComponent {
  private http = inject(HttpClient);

  email = '';
  error = '';
  successMsg = '';
  loading = false;
  isValidEmail = true;

  validateEmail(): void {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    this.isValidEmail = !this.email || emailRegex.test(this.email.trim());
  }

  async onSubmit(): Promise<void> {
    this.error = '';
    this.successMsg = '';

    const trimmed = this.email.trim();
    if (!trimmed) {
      this.error = 'Please enter your email address.';
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      this.error = 'Please enter a valid email address.';
      return;
    }

    this.loading = true;
    try {
      const response = await this.http.post<any>(
        `${environment.apiUrl}/auth/forgot-password`,
        { email: trimmed },
        { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) }
      ).toPromise();

      if (response && response.success) {
        this.successMsg = response.message || 'If your email is registered, you will receive a password reset link shortly.';
        this.email = ''; // Clear email field on success
      } else {
        this.error = response?.message || 'Failed to process password reset request.';
      }
    } catch (err: any) {
      console.error('Password reset error:', err);
      // Show generic message even on errors (security best practice)
      this.successMsg = 'If your email is registered, you will receive a password reset link shortly.';
    } finally {
      this.loading = false;
    }
  }
}
