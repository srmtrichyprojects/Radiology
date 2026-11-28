import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Modality } from '../../../../core/models';

export interface ModalityOption {
  id: string;
  label: string;
}

@Component({
  selector: 'app-modality-selector',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './modality-selector.component.html',
  styleUrl: './modality-selector.component.css',
})
export class ModalitySelectorComponent {
  @Input() modalities: Modality[] = [];
  @Input() selectedModality: string | null = null;
  @Output() selectModality = new EventEmitter<string>();

  // 5 Canonical modalities matching Reference Image 1
  row1: ModalityOption[] = [
    { id: 'ct', label: 'CT Scan' },
    { id: 'mammogram', label: 'Mammography' },
    { id: 'mri', label: 'MRI' },
  ];

  row2: ModalityOption[] = [
    { id: 'ultrasound', label: 'Ultrasound (USG)' },
    { id: 'xray', label: 'X-Ray' },
  ];

  isSelected(id: string): boolean {
    if (!this.selectedModality) return false;
    const cur = this.selectedModality.toLowerCase();
    const target = id.toLowerCase();
    if (cur === target) return true;
    if ((target === 'mammogram' || target === 'mammography') && (cur === 'mammogram' || cur === 'mammography')) {
      return true;
    }
    return false;
  }

  onSelect(id: string): void {
    const found = this.modalities.find((m) => {
      const mid = m.id.toLowerCase();
      if (mid === id.toLowerCase()) return true;
      if ((id === 'mammogram' || id === 'mammography') && (mid === 'mammogram' || mid === 'mammography')) return true;
      return false;
    });
    this.selectModality.emit(found ? found.id : id);
  }
}
