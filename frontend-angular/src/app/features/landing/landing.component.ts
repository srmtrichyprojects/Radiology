import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css',
})
export class LandingComponent {
  private readonly router = inject(Router);

  onStaffLogin(): void {
    // Reuse the existing authentication page and authentication flow.
    void this.router.navigate(['/login']);
  }
}
