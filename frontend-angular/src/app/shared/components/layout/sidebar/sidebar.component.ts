import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { ConsultationService } from '../../../../core/services/consultation.service';
import { getNavItems, NavItem } from '../../../../core/config/role.config';
import { User } from '../../../../core/models';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
})
export class SidebarComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private consultationService = inject(ConsultationService);
  private router = inject(Router);

  @Input() isOpen = false;
  @Output() toggle = new EventEmitter<void>();

  currentUser: User | null = null;
  navItems: NavItem[] = [];
  adminSubItems: NavItem[] = [];
  dashboardSubItems: NavItem[] = [];
  opdSubItems: NavItem[] = [];

  opdOpen = true;
  adminOpen = false;
  dashboardOpen = false;

  pendingCount = 0;
  currentRoute = '';

  private subs: Subscription[] = [];

  ngOnInit(): void {
    this.subs.push(
      this.authService.loggedInUser$.subscribe((user) => {
        this.currentUser = user;
        const nav = getNavItems(user?.role);
        this.navItems = nav.navItems;
        this.adminSubItems = nav.adminSubItems;
        this.dashboardSubItems = nav.dashboardSubItems;
        this.opdSubItems = nav.opdSubItems;
        this.updatePendingCount();
      })
    );

    this.currentRoute = this.router.url;
    this.checkActiveGroups(this.currentRoute);

    this.subs.push(
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e: any) => {
        this.currentRoute = e.urlAfterRedirects || e.url;
        this.checkActiveGroups(this.currentRoute);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  private checkActiveGroups(url: string): void {
    if (url.includes('opd-')) this.opdOpen = true;
    if (url.includes('admin-')) this.adminOpen = true;
    if (url.includes('radiology-')) this.dashboardOpen = true;
  }

  private async updatePendingCount(): Promise<void> {
    if (this.currentUser?.id) {
      this.pendingCount = await this.consultationService.getPendingCount(this.currentUser.id);
    }
  }

  getUserInitials(name?: string): string {
    if (!name) return '??';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  toggleOpd(): void {
    this.opdOpen = !this.opdOpen;
  }

  toggleAdmin(): void {
    this.adminOpen = !this.adminOpen;
  }

  toggleDashboard(): void {
    this.dashboardOpen = !this.dashboardOpen;
  }

  onLogout(): void {
    this.authService.logout();
  }

  navigateToProfile(): void {
    this.router.navigate(['/profile']);
    this.closeSidebarOnMobile();
  }

  onNavigate(event: Event): void {
    // Stop event propagation to prevent parent click handlers from firing
    event.stopPropagation();
    this.closeSidebarOnMobile();
  }

  closeSidebarOnMobile(): void {
    // Only close sidebar on mobile/tablet viewports (< 768px)
    // This prevents unwanted sidebar toggling on desktop when navigating
    if (this.isOpen && this.isMobileViewport()) {
      this.toggle.emit();
    }
  }

  private isMobileViewport(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    // Match the CSS breakpoint in sidebar.component.css (@media max-width: 768px)
    return window.innerWidth <= 768;
  }
}
