import { Component, ElementRef, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { StatisticsService } from '../../../core/services/statistics.service';

interface ModalityItem {
  name: string;
  count: number;
  color: string;
}

interface KPIMetrics {
  total: number;
  completed: number;
  emergency: number;
  noshow: number;
}

interface HourlyPoint {
  hourLabel: string;
  showLabel: boolean;
  count: number;
}

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-overview-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './overview-tab.component.html',
  styleUrls: ['./overview-tab.component.scss']
})
export class OverviewTabComponent implements OnInit {
  @ViewChild('modalityCard') modalityCardRef?: ElementRef<HTMLElement>;

  fromDate = getTodayStr();
  toDate   = getTodayStr();
  highlightModality = false;

  modalityData: ModalityItem[] = [
    { name: 'ULTRASOUND', count: 0, color: '#1b4f43' },
    { name: 'CT SCAN',    count: 0, color: '#2563eb' },
    { name: 'MRI',        count: 0, color: '#8b5cf6' },
    { name: 'X-RAY',      count: 0, color: '#ef4444' },
    { name: 'DOPPLER',    count: 0, color: '#f59e0b' },
    { name: 'MAMMOGRAM',  count: 0, color: '#ec4899' }
  ];
  totalScans = 0;
  metrics: KPIMetrics = { total: 0, completed: 0, emergency: 0, noshow: 0 };
  hourlyData: HourlyPoint[] = [];

  private readonly hours = [
    { label: '8 AM',  show: true,  hour: 8  },
    { label: '9 AM',  show: false, hour: 9  },
    { label: '10 AM', show: true,  hour: 10 },
    { label: '11 AM', show: false, hour: 11 },
    { label: '12 PM', show: true,  hour: 12 },
    { label: '1 PM',  show: false, hour: 13 },
    { label: '2 PM',  show: true,  hour: 14 },
    { label: '3 PM',  show: false, hour: 15 },
    { label: '4 PM',  show: true,  hour: 16 },
    { label: '5 PM',  show: false, hour: 17 },
    { label: '6 PM',  show: true,  hour: 18 },
    { label: '7 PM',  show: false, hour: 19 },
    { label: '8 PM',  show: true,  hour: 20 }
  ];

  constructor(
    private router: Router,
    private statisticsService: StatisticsService,
    private cdr: ChangeDetectorRef
  ) {
    this.hourlyData = this.hours.map(h => ({
      hourLabel: h.label,
      showLabel: h.show,
      count: 0
    }));
  }

  async ngOnInit(): Promise<void> {
    await this.initDatesAndLoad();
  }

  private async initDatesAndLoad(): Promise<void> {
    const today = getTodayStr();
    if (!this.fromDate) this.fromDate = today;
    if (!this.toDate) this.toDate = today;

    // Fetch all tokens to check if today has records or if we should default to latest active date
    const allTokens = await this.statisticsService.fetchTokensByDateRange('', '');
    if (allTokens && allTokens.length > 0) {
      const todayTokens = allTokens.filter(t => {
        const d = t.sequence_date || t.sequenceDate || (t.createdAt ? t.createdAt.split('T')[0] : '');
        return d === today;
      });
      // If today has no records yet (e.g. after midnight rollover), default to latest active sequence date
      if (todayTokens.length === 0) {
        const dates = allTokens
          .map(t => t.sequence_date || t.sequenceDate || (t.createdAt ? t.createdAt.split('T')[0] : ''))
          .filter(Boolean)
          .sort();
        if (dates.length > 0) {
          const latestDate = dates[dates.length - 1];
          this.fromDate = latestDate;
          this.toDate = latestDate;
        }
      }
    }

    await this.loadData();
  }

  async loadData(): Promise<void> {
    try {
      const tokens = await this.statisticsService.fetchTokensByDateRange(this.fromDate, this.toDate);

      // 1. Modality Mix
      const modCounts: Record<string, number> = {
        'ULTRASOUND': 0,
        'CT SCAN': 0,
        'MRI': 0,
        'X-RAY': 0,
        'DOPPLER': 0,
        'MAMMOGRAM': 0
      };

      tokens.forEach(t => {
        const mod = (t.modality_id || t.modalityId || '').toLowerCase().trim();
        if (mod === 'ct' || mod.includes('ct')) {
          modCounts['CT SCAN']++;
        } else if (mod === 'mri') {
          modCounts['MRI']++;
        } else if (mod === 'xray' || mod.includes('x-ray') || mod.includes('xray')) {
          modCounts['X-RAY']++;
        } else if (mod === 'ultrasound' || mod.includes('usg') || mod.includes('ultra')) {
          modCounts['ULTRASOUND']++;
        } else if (mod === 'doppler') {
          modCounts['DOPPLER']++;
        } else if (mod.includes('mammo')) {
          modCounts['MAMMOGRAM']++;
        }
      });

      this.modalityData = [
        { name: 'ULTRASOUND', count: modCounts['ULTRASOUND'], color: '#1b4f43' },
        { name: 'CT SCAN',    count: modCounts['CT SCAN'],    color: '#2563eb' },
        { name: 'MRI',        count: modCounts['MRI'],        color: '#8b5cf6' },
        { name: 'X-RAY',      count: modCounts['X-RAY'],      color: '#ef4444' },
        { name: 'DOPPLER',    count: modCounts['DOPPLER'],    color: '#f59e0b' },
        { name: 'MAMMOGRAM',  count: modCounts['MAMMOGRAM'],  color: '#ec4899' }
      ];
      this.totalScans = tokens.length;

      // 2. KPI Metrics
      const completed = tokens.filter(t => (t.status || '').toLowerCase() === 'completed').length;
      const emergency = tokens.filter(t => {
        const p = (t.priority || '').toUpperCase();
        return p === 'P1' || (t.priority || '').toLowerCase() === 'emergency';
      }).length;
      const noshow = tokens.filter(t => {
        const s = (t.status || '').toLowerCase();
        return s === 'no-show' || s === 'noshow';
      }).length;

      this.metrics = {
        total: tokens.length,
        completed,
        emergency,
        noshow
      };

      // 3. Hourly Activity / Patient Throughput
      const hourCounts: Record<number, number> = {};
      for (const h of this.hours) {
        hourCounts[h.hour] = 0;
      }

      tokens.forEach(t => {
        const dateStr = t.createdAt || t.created_at || t.queueEnteredAt || t.queue_entered_at;
        if (!dateStr) return;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return;
        const h = d.getHours();
        if (h <= 8) {
          hourCounts[8]++;
        } else if (h >= 20) {
          hourCounts[20]++;
        } else {
          hourCounts[h] = (hourCounts[h] || 0) + 1;
        }
      });

      this.hourlyData = this.hours.map(h => ({
        hourLabel: h.label,
        showLabel: h.show,
        count: hourCounts[h.hour] || 0
      }));
    } catch (err) {
      console.error('Failed to load overview data:', err);
    } finally {
      this.cdr.detectChanges();
    }
  }

  get donutSegments(): { stroke: string; strokeDasharray: string; strokeDashoffset: string }[] {
    const r = 38;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return this.modalityData
      .filter(m => m.count > 0)
      .map(m => {
        const pct = this.totalScans > 0 ? m.count / this.totalScans : 0;
        const dash = `${(pct * circ).toFixed(2)} ${((1 - pct) * circ).toFixed(2)}`;
        const seg = {
          stroke: m.color,
          strokeDasharray: dash,
          strokeDashoffset: (-offset * circ).toFixed(2)
        };
        offset += pct;
        return seg;
      });
  }

  pct(count: number): number {
    return this.totalScans > 0 ? Math.round((count / this.totalScans) * 100) : 0;
  }

  get completionRate(): number {
    return this.metrics.total > 0 ? Math.round((this.metrics.completed / this.metrics.total) * 100) : 0;
  }

  get noShowRate(): number {
    return this.metrics.total > 0 ? Math.round((this.metrics.noshow / this.metrics.total) * 100) : 0;
  }

  // ── Patient Throughput SVG geometry ──────────────────────────────────────
  private readonly plotLeft   = 52;
  private readonly plotRight  = 512;
  private readonly plotTop    = 18;
  private readonly plotBottom = 142;

  get maxHourlyValue(): number {
    const dataMax = Math.max(0, ...this.hourlyData.map(p => p.count));
    return Math.max(5, dataMax);
  }

  get yTicks(): { value: number; y: number }[] {
    const max = this.maxHourlyValue;
    const values = [max, Math.round(max * 0.66), Math.round(max * 0.33), 0];
    const unique = Array.from(new Set(values));
    return unique.map(val => ({
      value: val,
      y: this.plotBottom - (val / max) * (this.plotBottom - this.plotTop)
    }));
  }

  get chartPoints(): { x: number; y: number; label: string; showLabel: boolean; count: number }[] {
    const n = this.hourlyData.length;
    const step = n > 1 ? (this.plotRight - this.plotLeft) / (n - 1) : 0;
    const max = this.maxHourlyValue;
    return this.hourlyData.map((pt, i) => ({
      x: +(this.plotLeft + i * step).toFixed(1),
      y: +(this.plotBottom - (pt.count / max) * (this.plotBottom - this.plotTop)).toFixed(1),
      label: pt.hourLabel,
      showLabel: pt.showLabel,
      count: pt.count
    }));
  }

  get linePath(): string {
    const pts = this.chartPoints;
    if (!pts.length) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }

  get areaPath(): string {
    const pts = this.chartPoints;
    if (!pts.length) return '';
    const line = this.linePath;
    return `${line} L ${pts[pts.length - 1].x} ${this.plotBottom} L ${pts[0].x} ${this.plotBottom} Z`;
  }

  openQueueControl(): void {
    this.router.navigate(['/admin-module/queue-control']);
  }

  viewModalityMix(): void {
    this.modalityCardRef?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.highlightModality = true;
    setTimeout(() => {
      this.highlightModality = false;
    }, 1200);
  }
}
