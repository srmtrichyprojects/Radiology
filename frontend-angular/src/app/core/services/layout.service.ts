import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  /**
   * Desktop sidebar visibility (true = visible by default, false = collapsed / full-width mode)
   */
  readonly isSidebarVisible = signal<boolean>(true);

  /**
   * Mobile drawer visibility (true = open drawer, false = closed)
   */
  readonly isMobileOpen = signal<boolean>(false);

  /**
   * Toggles the sidebar visibility depending on viewport width:
   * - Desktop (>768px): hides or shows the sidebar, expanding the main layout to 100% width
   * - Mobile (<=768px): opens or closes the off-canvas drawer
   */
  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      this.isMobileOpen.update(open => !open);
    } else {
      this.isSidebarVisible.update(visible => !visible);
    }
  }

  /**
   * Explicitly set desktop sidebar visibility
   */
  setSidebarVisible(visible: boolean): void {
    this.isSidebarVisible.set(visible);
  }

  /**
   * Explicitly close mobile drawer (e.g. after navigation or overlay click)
   */
  closeMobile(): void {
    this.isMobileOpen.set(false);
  }
}
