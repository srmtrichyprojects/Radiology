import { Component, Output, EventEmitter, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule, AsyncPipe } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { ClockService } from '../../../../core/services/clock.service';

const MODULE_TITLES: Record<string, string> = {
  'opd-booking': 'New Booking',
  'opd-checkin': 'Scheduled Check-In',
  'queue-control': 'Queue Control',
  'investigation-room': 'Investigation Room',
  'waiting-display': 'Waiting Display',
  'patient': 'Patient Portal',
  'admin-dashboard': 'Admin Dashboard',
  'admin-resources': 'Resources',
  'admin-users': 'Users',
  'admin-duration': 'Duration',
  'admin-status': 'Status',
  'admin-worklog': 'WorkLog',
  'admin-overview': 'Overview',
  'radiology-resources': 'Resources',
  'radiology-users': 'User Management',
  'radiology-statistics': 'Registration Statistics',
  'notifications': 'Notifications',
  'access-denied': 'Access Denied',
};

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, AsyncPipe],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.css',
})
export class AppHeaderComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private clockService = inject(ClockService);
  private cdr = inject(ChangeDetectorRef);

  @Output() menuToggle = new EventEmitter<void>();

  title = 'Radiology Management';
  timeStr = '';
  readonly currentTime$ = this.clockService.currentTime$;

  private clockSub?: Subscription;
  private routerSub?: Subscription;

  ngOnInit(): void {
    // Immediately display current local time
    this.timeStr = this.clockService.getCurrentTime();

    // Continuously update time every second
    this.clockSub = this.clockService.currentTime$.subscribe((time) => {
      this.timeStr = time;
      this.cdr.markForCheck();
    });

    this.resolveTitle(this.router.url);
    this.routerSub = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e: any) => {
        this.resolveTitle(e.urlAfterRedirects || e.url);
      });
  }

  ngOnDestroy(): void {
    this.clockSub?.unsubscribe();
    this.routerSub?.unsubscribe();
  }

  private resolveTitle(url: string): void {
    if (!url) return;
    if (url.includes('radiology-statistics')) {
      this.title = 'Registration Statistics';
      return;
    }
    if (url.includes('radiology-users') || url.includes('admin-users')) {
      this.title = 'User Management';
      return;
    }
    if (url.includes('radiology-resources') || url.includes('admin-resources')) {
      this.title = 'Resources';
      return;
    }
    if (url.includes('opd-checkin') || url.includes('checkin') || url.includes('scheduled')) {
      this.title = 'Scheduled Check-In';
      return;
    }
    if (url.includes('opd-booking')) {
      this.title = 'New Booking';
      return;
    }
    if (url.includes('investigation-room')) {
      this.title = 'Investigation Room';
      return;
    }
    if (url.includes('queue-control')) {
      this.title = 'Queue Control';
      return;
    }
    if (url.includes('notifications')) {
      this.title = 'Notifications';
      return;
    }
    const clean = url.replace(/^\//, '').split('?')[0].split('/')[0];
    this.title = MODULE_TITLES[clean] || 'Radiology Management';
  }

  onMenuClick(): void {
    this.menuToggle.emit();
  }
}
