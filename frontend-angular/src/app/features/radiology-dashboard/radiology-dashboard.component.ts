import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule, NavigationEnd } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ResourcesTabComponent } from '../admin-dashboard/tabs/resources-tab/resources-tab.component';
import { UserManagementComponent } from './components/user-management/user-management.component';
import { RegistrationStatisticsComponent } from './components/registration-statistics/registration-statistics.component';

@Component({
  selector: 'app-radiology-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ResourcesTabComponent,
    UserManagementComponent,
    RegistrationStatisticsComponent,
  ],
  templateUrl: './radiology-dashboard.component.html',
  styleUrls: ['./radiology-dashboard.component.css']
})
export class RadiologyDashboardComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);

  activeTab: string = 'resources';
  currentUser: any = null;

  private subs: Subscription[] = [];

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
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
  }

  private detectActiveTab(): void {
    const url = this.router.url;
    if (url.includes('radiology-users')) {
      this.activeTab = 'users';
    } else if (url.includes('radiology-statistics')) {
      this.activeTab = 'statistics';
    } else {
      const tabParam = this.route.snapshot.paramMap.get('tab');
      if (tabParam) {
        this.activeTab = tabParam.replace('radiology-', '');
      } else {
        this.activeTab = 'resources';
      }
    }
  }
}
