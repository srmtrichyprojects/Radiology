import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './reset-password.component.html',
  styleUrls: ['../login/login.component.css', '../forgot-password/forgot-password.component.css', './reset-password.component.css'],
})
export class ResetPasswordComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  resetToken = '';
  password = '';
  confirmPassword = '';
  showPassword = false;
  showConfirmPassword = false;
  error = '';
  successMsg = '';
  loading = false;
  tokenMissing = false;

  ngOnInit(): void {
    // Extract token from URL query parameter
    this.route.queryParams.subscribe(params => {
      this.resetToken = params['token'] || '';
      if (!this.resetToken) {
        this.tokenMissing = true;
        this.error = 'Invalid or missing reset token. Please request a new password reset.';
      }
    });
  }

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

    if (this.tokenMissing || !this.resetToken) {
      this.error = 'Invalid or missing reset token. Please request a new password reset.';
      return;
    }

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
      const response = await this.http.post<any>(
        `${environment.apiUrl}/auth/reset-password`,
        {
          token: this.resetToken,
          newPassword: this.password,
          confirmPassword: this.confirmPassword
        },
        { headers: new HttpHeaders({ 'Content-Type': 'application/json' }) }
      ).toPromise();

      if (response && response.success) {
        this.successMsg = response.message || 'Password reset successfully! Redirecting to login...';
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 2000);
      } else {
        this.error = response?.message || 'Failed to reset password.';
      }
    } catch (err: any) {
      console.error('Password reset error:', err);
      if (err.status === 400 && err.error?.message) {
        this.error = err.error.message;
      } else {
        this.error = 'Failed to reset password. The link may have expired.';
      }
    } finally {
      this.loading = false;
    }
  }
}
