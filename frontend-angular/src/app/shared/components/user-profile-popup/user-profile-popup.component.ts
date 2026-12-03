import { Component, Input, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { HttpClient } from '@angular/common/http';
import { resolveApiUrl } from '../../../core/services/api-url.helper';
import { ChangePasswordModalComponent } from '../change-password-modal/change-password-modal.component';

@Component({
  selector: 'app-user-profile-popup',
  standalone: true,
  imports: [CommonModule, ChangePasswordModalComponent],
  templateUrl: './user-profile-popup.component.html',
  styleUrl: './user-profile-popup.component.css',
})
export class UserProfilePopupComponent implements OnInit {
  private authService = inject(AuthService);
  private http = inject(HttpClient);

  @Input() user: User | null = null;
  @Output() close = new EventEmitter<void>();

  fullUserProfile: any = null;
  loading = false;
  showChangePasswordModal = false;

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
        // Fallback to local user data
        this.fullUserProfile = this.user;
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      // Fallback to local user data
      this.fullUserProfile = this.user;
    } finally {
      this.loading = false;
    }
  }

  getUserInitials(): string {
    const name = this.fullUserProfile?.name || this.user?.name || '';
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

  onChangePassword(): void {
    this.showChangePasswordModal = true;
  }

  onCloseChangePassword(): void {
    this.showChangePasswordModal = false;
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
