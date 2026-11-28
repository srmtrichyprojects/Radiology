import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { getLandingPage } from '../../../core/config/role.config';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  showPassword = false;
  errorMsg = '';
  loading = false;

  get isLoading(): boolean {
    return this.loading;
  }
  set isLoading(val: boolean) {
    this.loading = val;
  }

  async onSubmit(): Promise<void> {
    if (this.loading) return; // Prevent duplicate login submissions

    this.errorMsg = '';
    this.loading = true;

    try {
      if (!this.email?.trim() || !this.password) {
        this.errorMsg = 'Please enter both email and password.';
        return;
      }

      const res = await this.authService.login(this.email, this.password);
      if (res.success) {
        const user = this.authService.currentUser;
        const targetPage = user?.role === 'Admin' || user?.role === 'Administrator'
          ? 'admin-module/dashboard'
          : (user ? getLandingPage(user.role) : 'login');
        await this.router.navigate(['/' + targetPage]);
      } else {
        this.errorMsg = res.message || 'Invalid Email or Password';
      }
    } catch (err: any) {
      this.errorMsg = err?.message || 'An unexpected error occurred during login.';
    } finally {
      this.loading = false;
    }
  }

  toggleShowPassword(): void {
    this.showPassword = !this.showPassword;
  }
}
