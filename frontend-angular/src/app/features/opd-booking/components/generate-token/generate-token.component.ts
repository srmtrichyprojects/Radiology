import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { QrCodeComponent } from '../../../../shared/components/qr-code/qr-code.component';
import { resolvePatientPortalBaseUrl } from '../../../../core/services/api-url.helper';

@Component({
  selector: 'app-generate-token',
  standalone: true,
  imports: [CommonModule, QrCodeComponent],
  templateUrl: './generate-token.component.html',
  styleUrl: './generate-token.component.css',
})
export class GenerateTokenComponent {
  @Input() tokenData: any = null;
  @Input() isGenerated = false;
  @Input() isSubmitting = false;

  @Output() generateToken = new EventEmitter<void>();
  @Output() bookNextPatient = new EventEmitter<void>();

  getPatientUrl(): string {
    if (!this.tokenData?.tokenNumber && !this.tokenData?.token_number && !this.tokenData?.id) return '';
    const tok = this.tokenData.tokenNumber || this.tokenData.token_number || this.tokenData.id;
    const baseUrl = resolvePatientPortalBaseUrl();
    return `${baseUrl.replace(/\/+$/, '')}/patient/${encodeURIComponent(tok)}`;
  }
}
