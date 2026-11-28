import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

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

  modalityData: ModalityItem[] = [];
  totalScans = 0;
  metrics: KPIMetrics = { total: 0, completed: 0, emergency: 0, noshow: 0 };
  hourlyData: HourlyPoint[] = [];

  private readonly hours = [
    { label: '8 AM',  show: true  },
    { label: '9 AM',  show: false },
    { label: '10 AM', show: true  },
    { label: '11 AM', show: false },
    { label: '12 PM', show: true  },
    { label: '1 PM',  show: false },
    { label: '2 PM',  show: true  },
    { label: '3 PM',  show: false },
    { label: '4 PM',  show: true  },
    { label: '5 PM',  show: false },
    { label: '6 PM',  show: true  },
    { label: '7 PM',  show: false },
    { label: '8 PM',  show: true  }
  ];

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    const today = getTodayStr();
    const isSingleToday = this.fromDate === today && this.toDate === today;

    if (isSingleToday) {
      // Exact initial state matching the reference screenshot for today's date
      this.modalityData = [
        { name: 'ULTRASOUND', count: 0, color: '#1b4f43' },
        { name: 'CT SCAN',    count: 0, color: '#2563eb' },
        { name: 'MRI',        count: 0, color: '#8b5cf6' },
        { name: 'X-RAY',      count: 0, color: '#ef4444' },
        { name: 'DOPPLER',    count: 0, color: '#f59e0b' },
        { name: 'MAMMOGRAM',  count: 0, color: '#ec4899' }
      ];
      this.totalScans = 0;
      this.metrics = { total: 0, completed: 0, emergency: 0, noshow: 0 };
      this.hourlyData = this.hours.map(h => ({
        hourLabel: h.label,
        showLabel: h.show,
        count: 0
      }));
      return;
    }

    // Historical / multi-day mock data when date range is changed
    const daySpan = this.calcDaySpan(this.fromDate, this.toDate);
    const scale = Math.max(1, daySpan);

    this.modalityData = [
      { name: 'ULTRASOUND', count: 10 * scale, color: '#1b4f43' },
      { name: 'CT SCAN',    count: 14 * scale, color: '#2563eb' },
      { name: 'MRI',        count: 18 * scale, color: '#8b5cf6' },
      { name: 'X-RAY',      count: 22 * scale, color: '#ef4444' },
      { name: 'DOPPLER',    count: 6  * scale, color: '#f59e0b' },
      { name: 'MAMMOGRAM',  count: 4  * scale, color: '#ec4899' }
    ];
    this.totalScans = this.modalityData.reduce((sum, m) => sum + m.count, 0);

    const completed = Math.round(this.totalScans * 0.85);
    const emergency = Math.max(1, Math.round(this.totalScans * 0.05));
    const noshow    = Math.max(0, this.totalScans - completed - emergency);
    this.metrics = {
      total: this.totalScans,
      completed,
      emergency,
      noshow
    };

    const sampleCurve = [2, 4, 7, 9, 11, 8, 6, 10, 9, 7, 5, 3, 2];
    this.hourlyData = this.hours.map((h, idx) => ({
      hourLabel: h.label,
      showLabel: h.show,
      count: sampleCurve[idx] * scale
    }));
  }

  private calcDaySpan(from: string, to: string): number {
    if (!from || !to) return 1;
    const f = new Date(from).getTime();
    const t = new Date(to).getTime();
    if (isNaN(f) || isNaN(t) || t < f) return 1;
    return Math.min(30, Math.round((t - f) / 86400000) + 1);
  }

  get donutSegments(): { stroke: string; strokeDasharray: string; strokeDashoffset: string }[] {
    const r = 38;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return this.modalityData.map(m => {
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
    // Deduplicate in case of small max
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
