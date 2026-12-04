import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface LoadingState {
  isLoading: boolean;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private loadingSubject = new BehaviorSubject<LoadingState>({ isLoading: false });
  public loading$: Observable<LoadingState> = this.loadingSubject.asObservable();

  private loadingMap = new Map<string, boolean>();

  /**
   * Show loading indicator with optional custom message
   * @param key - Unique identifier for this loading operation
   * @param message - Optional loading message (default: "Loading, please wait...")
   */
  show(key: string = 'global', message?: string): void {
    this.loadingMap.set(key, true);
    this.updateLoadingState(message);
  }

  /**
   * Hide loading indicator for specific key
   * @param key - Unique identifier for this loading operation
   */
  hide(key: string = 'global'): void {
    this.loadingMap.delete(key);
    this.updateLoadingState();
  }

  /**
   * Hide all loading indicators
   */
  hideAll(): void {
    this.loadingMap.clear();
    this.updateLoadingState();
  }

  /**
   * Check if any loading operation is active
   */
  isLoading(): boolean {
    return this.loadingMap.size > 0;
  }

  private updateLoadingState(message?: string): void {
    const isLoading = this.loadingMap.size > 0;
    this.loadingSubject.next({ 
      isLoading, 
      message: message || 'Loading, please wait...' 
    });
  }
}
