import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule, NavigationEnd } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { StatisticsService } from '../../core/services/statistics.service';
import { ResourcesTabComponent } from './tabs/resources-tab/resources-tab.component';
import { UsersTabComponent } from './tabs/users-tab/users-tab.component';
import { DurationTabComponent } from './tabs/duration-tab/duration-tab.component';
import { StatusTabComponent } from './tabs/status-tab/status-tab.component';
import { WorkLogTabComponent } from './tabs/worklog-tab/worklog-tab.component';
import { OverviewTabComponent } from './tabs/overview-tab/overview-tab.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ResourcesTabComponent,
    UsersTabComponent,
    DurationTabComponent,
    StatusTabComponent,
    WorkLogTabComponent,
    OverviewTabComponent,
  ],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);
  private statisticsService = inject(StatisticsService);

  activeTab: string = 'dashboard';
  currentUser: any = null;

  // Operational metrics for the landing page
  metrics = {
    patientsToday: 0,
    activeRooms: 0,
    activeMachines: 0,
    activeRadiologists: 0,
    emergencyCases: 0,
    patientsWaiting: 0,
  };

  private subs: Subscription[] = [];
  private metricsTimer: any = null;

  ngOnInit(): void {
    this.subs.push(
      this.authService.currentUser$.subscribe((u) => {
        this.currentUser = u;
      })
    );

    this.detectActiveTab();

    this.subs.push(
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
        this.detectActiveTab();
      })
    );

    this.loadMetrics();
    this.metricsTimer = setInterval(() => this.loadMetrics(), 30000);
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    if (this.metricsTimer) clearInterval(this.metricsTimer);
  }

  private detectActiveTab(): void {
    const url = this.router.url;
    if (url.includes('admin-resources')) this.activeTab = 'resources';
    else if (url.includes('admin-users')) this.activeTab = 'users';
    else if (url.includes('admin-duration')) this.activeTab = 'duration';
    else if (url.includes('admin-status')) this.activeTab = 'status';
    else if (url.includes('admin-worklog')) this.activeTab = 'worklog';
    else if (url.includes('admin-overview')) this.activeTab = 'overview';
    else {
      const tabParam = this.route.snapshot.paramMap.get('tab');
      if (tabParam) {
        this.activeTab = tabParam.replace('admin-', '');
      } else {
        this.activeTab = 'dashboard';
      }
    }
  }

  async loadMetrics(): Promise<void> {
    try {
      const data = await this.statisticsService.fetchAdminDashboardMetrics();
      this.metrics = data;
    } catch (err) {
      console.warn('Failed to load operational metrics:', err);
    }
  }
}
