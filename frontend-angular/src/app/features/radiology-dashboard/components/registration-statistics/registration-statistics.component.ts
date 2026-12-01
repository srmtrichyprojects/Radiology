import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StatisticsService, formatDisplayDate } from '../../../../core/services/statistics.service';

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // 251.327

@Component({
  selector: 'app-registration-statistics',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './registration-statistics.component.html',
  styleUrls: ['./registration-statistics.component.css']
})
export class RegistrationStatisticsComponent implements OnInit {
  private statsService = inject(StatisticsService);
  private cdr = inject(ChangeDetectorRef);

  fromDate: string = '2026-10-09';
  toDate: string = '2026-11-06';
  tokens: any[] = [];
  loading: boolean = true;
  selectedCategory: 'all' | 'completed' | 'emergency' | 'noshow' = 'all';

  readonly circumference = CIRCUMFERENCE;
  readonly radius = RADIUS;

  async ngOnInit(): Promise<void> {
    try {
      const bounds = await this.statsService.fetchAvailableDateBounds();
      if (bounds.minDate && bounds.maxDate) {
        this.fromDate = bounds.minDate;
        this.toDate = bounds.maxDate;
      }
    } catch (e) {
      console.warn('Could not load bounds:', e);
    }

    await this.loadTokens();
  }

  async loadTokens(): Promise<void> {
    if (!this.fromDate || !this.toDate) return;
    try {
      this.loading = true;
      this.cdr.markForCheck();
      this.tokens = await this.statsService.fetchTokensByDateRange(this.fromDate, this.toDate);
    } catch (err) {
      console.error('Error loading tokens:', err);
      this.tokens = [];
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  onDateChange(): void {
    this.loadTokens();
  }

  onTileClick(category: 'all' | 'completed' | 'emergency' | 'noshow'): void {
    this.selectedCategory = category;
  }

  get filteredTokensForTable(): any[] {
    let list = this.tokens;
    
    if (this.selectedCategory === 'completed') {
      list = list.filter(t => (t.status || '').toLowerCase() === 'completed');
    } else if (this.selectedCategory === 'emergency') {
      list = list.filter(t => (t.priority || '').toUpperCase() === 'P1');
    } else if (this.selectedCategory === 'noshow') {
      list = list.filter(t => (t.status || '').toLowerCase() === 'no-show' || (t.status || '').toLowerCase() === 'noshow');
    }
    
    return list;
  }

  get totals(): {
    total: number;
    completed: number;
    emergency: number;
    noshow: number;
    completedPercent: number;
    emergencyPercent: number;
    noshowPercent: number;
  } {
    return this.statsService.calculateRegistrationMetrics(this.tokens);
  }

  get dailyData(): { dailyRows: any[]; trendPoints: any[] } {
    return this.statsService.calculateDailyRegistrationData(this.tokens);
  }

  get dailyRows(): any[] {
    // Calculate daily data using FILTERED tokens for table display only
    const dateMap: Record<string, any> = {};
    this.filteredTokensForTable.forEach((t) => {
      const d = t.sequence_date;
      if (!d) return;
      if (!dateMap[d]) {
        dateMap[d] = {
          date: d,
          total: 0,
          completed: 0,
          emergency: 0,
          noshow: 0,
        };
      }
      dateMap[d].total += 1;
      const st = (t.status || '').toLowerCase();
      const prio = (t.priority || '').toUpperCase();
      if (st === 'completed') dateMap[d].completed += 1;
      if (prio === 'P1') dateMap[d].emergency += 1;
      if (st === 'no-show' || st === 'noshow') dateMap[d].noshow += 1;
    });
    
    return Object.values(dateMap).sort((a: any, b: any) => b.date.localeCompare(a.date));
  }

  get maxVal(): number {
    const vals = this.dailyData.trendPoints.map((d) => d.total);
    return vals.length ? Math.max(...vals, 5) : 5;
  }

  get yTicks(): { y: number; value: number }[] {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: 20 + ratio * 140,
      value: Math.round(this.maxVal - ratio * this.maxVal),
    }));
  }

  get points(): { x: number; y: number; label: string; value: number }[] {
    const tp = this.dailyData.trendPoints;
    if (tp.length === 0) return [];
    if (tp.length === 1) {
      const y = 160 - (tp[0].total / this.maxVal) * 130;
      return [{ x: 210, y, label: tp[0].date, value: tp[0].total }];
    }
    return tp.map((d, index) => {
      const x = 40 + (index / (tp.length - 1)) * 340;
      const y = 160 - (d.total / this.maxVal) * 130;
      return { x, y, label: d.date, value: d.total };
    });
  }

  get trendPath(): string {
    const pts = this.points;
    if (pts.length <= 1) return '';
    return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }

  get areaPath(): string {
    const pts = this.points;
    if (pts.length <= 1) return '';
    return `M ${pts[0].x} 160 L ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')} L ${pts[pts.length - 1].x} 160 Z`;
  }

  get completedFraction(): number {
    return this.totals.total ? this.totals.completed / this.totals.total : 0;
  }

  get emergencyFraction(): number {
    return this.totals.total ? this.totals.emergency / this.totals.total : 0;
  }

  get noshowFraction(): number {
    return this.totals.total ? this.totals.noshow / this.totals.total : 0;
  }

  get completedDash(): number {
    return this.completedFraction * CIRCUMFERENCE;
  }

  get emergencyDash(): number {
    return this.emergencyFraction * CIRCUMFERENCE;
  }

  get noshowDash(): number {
    return this.noshowFraction * CIRCUMFERENCE;
  }

  get emergencyOffset(): number {
    return -this.completedDash;
  }

  get noshowOffset(): number {
    return -(this.completedDash + this.emergencyDash);
  }

  formatDate(dateStr?: string, includeYear: boolean = true): string {
    return formatDisplayDate(dateStr, includeYear);
  }
}
