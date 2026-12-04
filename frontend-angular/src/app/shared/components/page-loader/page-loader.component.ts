import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-page-loader',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-loader" *ngIf="isLoading">
      <div class="loader-content">
        <div class="spinner"></div>
        <p class="loader-text">{{ message }}</p>
      </div>
    </div>
  `,
  styles: [`
    .page-loader {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      width: 100%;
    }

    .loader-content {
      text-align: center;
      padding: 2rem;
    }

    .spinner {
      width: 48px;
      height: 48px;
      margin: 0 auto 1.5rem;
      border: 5px solid #e0e0e0;
      border-top: 5px solid #0066cc;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .loader-text {
      font-size: 15px;
      color: #555;
      font-weight: 500;
      margin: 0;
      letter-spacing: 0.3px;
    }
  `]
})
export class PageLoaderComponent {
  @Input() isLoading: boolean = true;
  @Input() message: string = 'Loading, please wait...';
}
