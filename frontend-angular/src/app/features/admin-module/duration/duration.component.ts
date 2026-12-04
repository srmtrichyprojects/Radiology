import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ProtocolDurationService,
  ModalitySection,
  AdminProtocolItem,
} from '../../../core/services/protocol-duration.service';
import { PageLoaderComponent } from '../../../shared/components/page-loader/page-loader.component';

export interface Protocol {
  id: number | string;
  name: string;
  protocolId: string;
  duration: number; // in minutes
}

@Component({
  selector: 'app-duration',
  standalone: true,
  imports: [CommonModule, FormsModule, PageLoaderComponent],
  templateUrl: './duration.component.html',
  styleUrls: ['./duration.component.scss'],
})
export class DurationComponent implements OnInit {
  private protocolDurationService = inject(ProtocolDurationService);

  showCreateModal = false;
  isLoading = true;
  loadError: string | null = null;

  createForm = {
    modality: 'CT Scan',
    name: '',
    protocolId: '',
    duration: 15,
  };

  modalityOptions = ['CT Scan', 'Mammography', 'MRI', 'Ultrasound (USG)', 'X-Ray'];

  sections: ModalitySection[] = [];

  async ngOnInit(): Promise<void> {
    await this.loadSections();
  }

  async loadSections(): Promise<void> {
    this.isLoading = true;
    this.loadError = null;
    try {
      this.sections = await this.protocolDurationService.getSections();
    } catch (error) {
      console.error('Failed to load protocol sections:', error);
      this.loadError = 'Failed to load protocols. Please try refreshing the page.';
    } finally {
      this.isLoading = false;
    }
  }

  increment(p: AdminProtocolItem | Protocol): void {
    p.duration += 5;
    this.protocolDurationService.updateProtocolDuration(p.protocolId, p.duration);
  }

  decrement(p: AdminProtocolItem | Protocol): void {
    p.duration = Math.max(5, p.duration - 5);
    this.protocolDurationService.updateProtocolDuration(p.protocolId, p.duration);
  }

  openCreate(): void {
    this.createForm = { modality: 'CT Scan', name: '', protocolId: '', duration: 15 };
    this.showCreateModal = true;
  }

  closeCreate(): void {
    this.showCreateModal = false;
  }

  async saveCreate(): Promise<void> {
    if (!this.createForm.name.trim() || !this.createForm.protocolId.trim()) return;

    await this.protocolDurationService.createProtocol({
      modality: this.createForm.modality,
      name: this.createForm.name,
      protocolId: this.createForm.protocolId,
      duration: this.createForm.duration,
    });

    await this.loadSections();
    this.closeCreate();
  }
}
