import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { AppHeaderComponent } from '../app-header/app-header.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, SidebarComponent, AppHeaderComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.css',
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  private router = inject(Router);

  sidebarCollapsed = false;
  sidebarOpen = false;
  isFullScreen = false;

  get isWaitingDisplay(): boolean {
    return this.router.url.includes('waiting-display');
  }

  private fsListener = () => {
    if (typeof document !== 'undefined') {
      this.isFullScreen = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
    }
  };

  ngOnInit(): void {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem('rms_sidebar_collapsed');
      if (saved !== null) {
        this.sidebarCollapsed = saved === 'true';
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this.fsListener);
      document.addEventListener('webkitfullscreenchange', this.fsListener);
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this.fsListener);
      document.removeEventListener('webkitfullscreenchange', this.fsListener);
    }
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    this.sidebarOpen = !this.sidebarOpen;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('rms_sidebar_collapsed', String(this.sidebarCollapsed));
    }
  }
}
