import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

const ROUTE_TITLES: Record<string, string> = {
  'dashboard':     'Admin Dashboard',
  'statistics':    'Admin Dashboard',
  'queue-control': 'Queue Control',
  'notifications': 'Notifications',
  'resources':     'Resources',
  'users':         'Users',
  'duration':      'Duration',
  'status':        'Status',
  'worklog':       'WorkLog',
  'overview':      'Overview',
  'machines':      'Machines',
  'rooms':         'Rooms',
};

@Component({
  selector: 'app-admin-module-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './admin-module-layout.component.html',
  styleUrls: ['./admin-module-layout.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminModuleLayoutComponent implements OnInit, OnDestroy {
  currentTime = '';
  pageTitle   = 'Admin Dashboard';
  sidebarCollapsed = false;
  adminMenuOpen    = true;

  private clockTimer: any;
  private routerSub = new Subscription();
  currentUser: any = null;

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.routerSub.add(this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
      this.cdr.markForCheck();
    }));
    this.updateClock();
    this.clockTimer = setInterval(() => this.updateClock(), 1000);

    // Set initial title from current URL
    this.setTitleFromUrl(this.router.url);

    // Update title on every navigation
    this.routerSub.add(
      this.router.events
        .pipe(filter(e => e instanceof NavigationEnd))
        .subscribe((e: any) => this.setTitleFromUrl(e.urlAfterRedirects || e.url))
    );
  }

  ngOnDestroy(): void {
    if (this.clockTimer) clearInterval(this.clockTimer);
    this.routerSub.unsubscribe();
  }

  private setTitleFromUrl(url: string): void {
    const segments = url.replace(/^\//, '').split('?')[0].split('/');
    const segment = segments[0] === 'admin-module' ? (segments[1] || 'dashboard') : segments[0];
    this.pageTitle = ROUTE_TITLES[segment] ?? 'Admin Dashboard';
  }

  private updateClock(): void {
    const now  = new Date();
    const h    = now.getHours();
    const m    = now.getMinutes();
    const s    = now.getSeconds();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hh   = h % 12 || 12;
    this.currentTime =
      `${String(hh).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${ampm}`;
    this.cdr.markForCheck();
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  toggleAdminMenu(): void {
    this.adminMenuOpen = !this.adminMenuOpen;
  }

  getUserInitials(name?: string): string {
    if (!name) return 'AU';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }

  logout(): void {
    this.authService.logout();
  }
}
