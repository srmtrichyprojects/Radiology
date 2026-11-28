import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { DashboardService, Metrics } from '../services/dashboard.service';

interface StatCard {
  key: keyof Metrics;
  label: string;
  icon: string;
  navText: string;
  route: string;
}

@Component({
  selector: 'app-statistics-cards',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistics-cards.component.html',
  styleUrls: ['./statistics-cards.component.scss']
})
export class StatisticsCardsComponent implements OnInit, OnDestroy {
  metrics: Metrics = {
    patientsToday: 0,
    activeRooms: 0,
    activeMachines: 0,
    activeRadiologists: 0,
    emergencyCases: 0,
    patientsWaiting: 0
  };
  private sub = new Subscription();

  constructor(
    private svc: DashboardService, 
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadMetrics();
    this.sub.add(interval(15000).subscribe(() => this.loadMetrics()));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  async loadMetrics(): Promise<void> {
    try { 
      this.metrics = await this.svc.fetchMetrics();
      this.cdr.detectChanges();
    } catch (e) {
      console.error('Failed to load dashboard metrics:', e);
    }
  }

  cards: StatCard[] = [
    { key: 'patientsToday',      label: 'Patients Today',      icon: 'patients',      navText: 'View Overview',  route: '/admin-module/overview'      },
    { key: 'activeRooms',        label: 'Active Rooms',        icon: 'rooms',         navText: 'View Rooms',     route: '/admin-module/resources'     },
    { key: 'activeMachines',     label: 'Active Machines',     icon: 'machines',      navText: 'View Status',    route: '/admin-module/status'        },
    { key: 'activeRadiologists', label: 'Active Radiologists', icon: 'radiologists',  navText: 'View Staff',     route: '/admin-module/users'         },
    { key: 'emergencyCases',     label: 'Emergency Cases',     icon: 'emergency',     navText: 'Open Queue',     route: '/admin-module/queue-control' },
    { key: 'patientsWaiting',    label: 'Patients Waiting',    icon: 'waiting',       navText: 'Manage Queue',   route: '/admin-module/queue-control' },
  ];

  valueOf(key: keyof Metrics): number {
    return this.metrics[key] ?? 0;
  }

  navigateTo(card: StatCard): void {
    this.router.navigate([card.route]);
  }
}
