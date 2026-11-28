import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { getLandingPage } from '../../core/config/role.config';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './access-denied.component.html',
  styleUrl: './access-denied.component.css',
})
export class AccessDeniedComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  onGoHome(): void {
    const user = this.authService.currentUser;
    const landing = user ? getLandingPage(user.role) : 'login';
    this.router.navigate(['/' + landing]);
  }
}
