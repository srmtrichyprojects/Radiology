import { Component, EventEmitter, Input, OnInit, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-display-header',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './display-header.component.html',
  styleUrls: ['./display-header.component.css']
})
export class DisplayHeaderComponent implements OnInit, OnDestroy {
  @Input() isFullScreen: boolean = false;
  @Output() enterFullScreen = new EventEmitter<void>();

  timeStr: string = '';
  private timer: any = null;

  ngOnInit() {
    this.updateTime();
    this.timer = setInterval(() => this.updateTime(), 1000);
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private updateTime() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    this.timeStr = `${hours}:${minutes} ${ampm}`;
  }

  onFullscreenClick() {
    this.enterFullScreen.emit();
  }
}
