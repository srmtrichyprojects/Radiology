import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Patient } from '../../../../core/models';
import patientsRaw from '../../../../../assets/data/patients.json';

@Component({
  selector: 'app-uhid-scanner-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './uhid-scanner-modal.component.html',
  styleUrl: './uhid-scanner-modal.component.css',
})
export class UhidScannerModalComponent implements OnChanges {
  @Input() isOpen = false;
  @Output() close = new EventEmitter<void>();
  @Output() scanSuccess = new EventEmitter<Partial<Patient>>();

  scanStatus: 'ready' | 'scanning' | 'success' = 'ready';
  scannedPatient: any = null;
  manualCode = '';
  samplePatients = (patientsRaw as any[]).slice(0, 4);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen'] && this.isOpen) {
      this.scanStatus = 'ready';
      this.scannedPatient = null;
      this.manualCode = '';
    }
  }

  onClose(): void {
    this.close.emit();
  }

  processCode(code: string): void {
    if (!code || !code.trim()) return;
    const cleanCode = code.trim().toUpperCase();
    this.scanStatus = 'scanning';

    setTimeout(() => {
      const found = (patientsRaw as any[]).find(
        (p) =>
          p.uhid.toUpperCase() === cleanCode ||
          p.uhid.toUpperCase().includes(cleanCode) ||
          p.name.toUpperCase().includes(cleanCode)
      );

      if (found) {
        this.scannedPatient = found;
        this.scanStatus = 'success';
        setTimeout(() => {
          this.scanSuccess.emit(found);
          this.onClose();
        }, 900);
      } else {
        const newPatientTemplate = {
          uhid: cleanCode.startsWith('UHID-') ? cleanCode : `UHID-${cleanCode}`,
          name: '',
          age: '',
          gender: '',
        };
        this.scannedPatient = newPatientTemplate;
        this.scanStatus = 'success';
        setTimeout(() => {
          this.scanSuccess.emit(newPatientTemplate);
          this.onClose();
        }, 900);
      }
    }, 400);
  }

  onSampleClick(patient: any): void {
    this.processCode(patient.uhid);
  }
}
