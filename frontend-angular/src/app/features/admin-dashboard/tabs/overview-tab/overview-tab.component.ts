import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StatisticsService } from '../../../../core/services/statistics.service';

@Component({
  selector: 'app-overview-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './overview-tab.component.html',
  styleUrls: ['./overview-tab.component.css']
})
export class OverviewTabComponent implements OnInit {
  fromDate: string = '';
  toDate: string = '';
  tokens: any[] = [];
  loading: boolean = false;

  modalityData: any = { total: 0, items: [], segments: [] };
  throughputData: any = { isHourly: false, points: [], maxCount: 5 };
  metrics: any = { total: 0, completed: 0, emergency: 0, noshow: 0 };

  tpCoords: any[] = [];
  tpLinePath: string = '';
  tpAreaPath: string = '';
  gridSteps: number[] = [0, 2, 4, 5];

  constructor(private statisticsService: StatisticsService) {
    const today = new Date().toISOString().split('T')[0];
    this.fromDate = today;
    this.toDate = today;
  }

  async ngOnInit(): Promise<void> {
    await this.loadTokens();
  }

  async onDateChange(): Promise<void> {
    await this.loadTokens();
  }

  async loadTokens(): Promise<void> {
    if (!this.fromDate || !this.toDate) return;
    this.loading = true;
    try {
      this.tokens = await this.statisticsService.fetchTokensByDateRange(this.fromDate, this.toDate);
      this.computeMetrics();
    } catch (e) {
      console.error('Error loading tokens for overview:', e);
      this.tokens = [];
      this.computeMetrics();
    } finally {
      this.loading = false;
    }
  }

  private computeMetrics(): void {
    this.modalityData = this.statisticsService.calculateModalityDistribution(this.tokens, 38);
    this.throughputData = this.statisticsService.calculateThroughput(this.tokens, this.fromDate, this.toDate);
    this.metrics = this.statisticsService.calculateRegistrationMetrics(this.tokens);

    const maxTpVal = Math.max(this.throughputData.maxCount || 5, 5);
    const tpPoints = this.throughputData.points || [];

    if (tpPoints.length === 0) {
      this.tpCoords = [];
      this.tpLinePath = '';
      this.tpAreaPath = '';
    } else if (tpPoints.length === 1) {
      const y = 145 - (tpPoints[0].count / maxTpVal) * 115;
      this.tpCoords = [{ x: 250, y, ...tpPoints[0] }];
      this.tpLinePath = '';
      this.tpAreaPath = '';
    } else {
      this.tpCoords = tpPoints.map((p: any, idx: number) => {
        const x = 45 + (idx / (tpPoints.length - 1)) * 410;
        const y = 145 - (p.count / maxTpVal) * 115;
        return { x, y, ...p };
      });

      this.tpLinePath = this.tpCoords.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      this.tpAreaPath = `${this.tpLinePath} L ${this.tpCoords[this.tpCoords.length - 1].x.toFixed(1)} 145 L ${this.tpCoords[0].x.toFixed(1)} 145 Z`;
    }

    const steps = [0, Math.round(maxTpVal * 0.33), Math.round(maxTpVal * 0.66), maxTpVal];
    this.gridSteps = Array.from(new Set(steps)).sort((a, b) => a - b);
  }

  getGridY(val: number): number {
    const maxTpVal = Math.max(this.throughputData.maxCount || 5, 5);
    return 145 - (val / maxTpVal) * 115;
  }

  shouldShowLabel(pt: any, idx: number): boolean {
    if (this.throughputData.isHourly) {
      return pt.hour % 2 === 0;
    }
    return (
      this.tpCoords.length <= 8 ||
      idx % Math.ceil(this.tpCoords.length / 6) === 0 ||
      idx === this.tpCoords.length - 1
    );
  }
}
