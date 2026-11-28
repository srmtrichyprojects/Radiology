import { Component, Input, Output, EventEmitter, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UhidScannerModalComponent } from '../uhid-scanner-modal/uhid-scanner-modal.component';
import { Patient } from '../../../../core/models';
import patientsRaw from '../../../../../assets/data/patients.json';

@Component({
  selector: 'app-patient-information',
  standalone: true,
  imports: [CommonModule, FormsModule, UhidScannerModalComponent],
  templateUrl: './patient-information.component.html',
  styleUrl: './patient-information.component.css',
})
export class PatientInformationComponent {
  @Input() patientData: any = {};
  @Input() errors: Record<string, string> = {};
  @Output() fieldChange = new EventEmitter<{ field: string; value: any }>();

  @ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;

  dragOver = false;
  uploadError = '';
  isScannerOpen = false;
  billingOpen = false;

  genderOptions = ['Male', 'Female', 'Other'];
  patientSourceOptions = ['Outpatient (OP)', 'Inpatient (IP)', 'Emergency', 'ICU'];
  mobilityOptions = ['Ambulatory', 'Wheelchair', 'Stretcher', 'ICU with lines', 'Incubator neonate'];

  toggleBilling(): void {
    this.billingOpen = !this.billingOpen;
  }

  onField(field: string, value: any): void {
    this.fieldChange.emit({ field, value });
  }

  onUhidInput(val: string): void {
    this.onField('uhid', val);
    const clean = val.trim().toUpperCase();
    if (clean.length >= 7) {
      const match = (patientsRaw as any[]).find((p) => p.uhid.toUpperCase() === clean);
      if (match) {
        this.onField('name', match.name);
        this.onField('age', String(match.age));
        this.onField('gender', match.gender);
        if (match.mobile) this.onField('mobile', match.mobile);
      }
    }
  }

  handleScanSuccess(scannedData: any): void {
    if (!scannedData) return;
    if (scannedData.name) this.onField('name', scannedData.name);
    if (scannedData.uhid) this.onField('uhid', scannedData.uhid);
    if (scannedData.age) this.onField('age', String(scannedData.age));
    if (scannedData.gender) this.onField('gender', scannedData.gender);
    if (scannedData.mobile) this.onField('mobile', scannedData.mobile);
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragOver = true;
  }

  onDragLeave(): void {
    this.dragOver = false;
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver = false;
    if (e.dataTransfer?.files && e.dataTransfer.files[0]) {
      this.validateAndSetFile(e.dataTransfer.files[0]);
    }
  }

  triggerFileInput(): void {
    this.fileInputRef?.nativeElement.click();
  }

  onFileSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.validateAndSetFile(input.files[0]);
    }
  }

  removeFile(): void {
    this.onField('uploadedBill', null);
    this.uploadError = '';
  }

  private validateAndSetFile(file: File): void {
    this.uploadError = '';
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['jpg', 'jpeg', 'png', 'pdf'].includes(ext)) {
      this.uploadError = 'Invalid file type. Only JPG, JPEG, PNG, or PDF accepted.';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.uploadError = 'File exceeds the 10 MB limit.';
      return;
    }

    const fileMeta = {
      name: file.name,
      size: file.size,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      type: ext,
    };
    this.onField('uploadedBill', fileMeta);
  }
}
