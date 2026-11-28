import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface Protocol {
  id: number;
  name: string;
  protocolId: string;
  duration: number; // in minutes
}

export interface ModalitySection {
  key: string;
  label: string;
  protocols: Protocol[];
}

@Component({
  selector: 'app-duration',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './duration.component.html',
  styleUrls: ['./duration.component.scss']
})
export class DurationComponent {
  showCreateModal = false;

  createForm = {
    modality: 'CT Scan',
    name: '',
    protocolId: '',
    duration: 15
  };

  modalityOptions = ['CT Scan', 'Mammography', 'MRI', 'Ultrasound (USG)', 'X-Ray'];

  sections: ModalitySection[] = [
    {
      key: 'ct',
      label: 'CT Scan',
      protocols: [
        { id: 1, name: 'CT Abdomen & Pelvis', protocolId: 'P-CT-ABD',  duration: 25 },
        { id: 2, name: 'CT Head/Brain',        protocolId: 'P-CT-HEAD', duration: 20 }
      ]
    },
    {
      key: 'mam',
      label: 'Mammography',
      protocols: [
        { id: 3, name: 'Bilateral Mammogram', protocolId: 'P-MAM-BILAT', duration: 20 }
      ]
    },
    {
      key: 'mri',
      label: 'MRI',
      protocols: [
        { id: 4, name: 'MRI Brain', protocolId: 'P-MRI-BRAIN', duration: 45 },
        { id: 5, name: 'MRI Spine', protocolId: 'P-MRI-SPINE', duration: 45 }
      ]
    },
    {
      key: 'usg',
      label: 'Ultrasound (USG)',
      protocols: [
        { id: 6, name: 'USG Abdomen', protocolId: 'P-USG-ABD', duration: 15 },
        { id: 7, name: 'USG Pelvis',  protocolId: 'P-USG-PEL', duration: 15 }
      ]
    },
    {
      key: 'xr',
      label: 'X-Ray',
      protocols: [
        { id: 8, name: 'X-Ray Chest PA', protocolId: 'P-XR-CHEST', duration:  5 },
        { id: 9, name: 'X-Ray Limb',     protocolId: 'P-XR-LIMB',  duration: 10 }
      ]
    }
  ];

  private nextId = 10;

  increment(p: Protocol): void {
    p.duration += 5;
  }

  decrement(p: Protocol): void {
    p.duration = Math.max(5, p.duration - 5);
  }

  openCreate(): void {
    this.createForm = { modality: 'CT Scan', name: '', protocolId: '', duration: 15 };
    this.showCreateModal = true;
  }

  closeCreate(): void {
    this.showCreateModal = false;
  }

  saveCreate(): void {
    if (!this.createForm.name.trim() || !this.createForm.protocolId.trim()) return;

    const labelMap: Record<string, string> = {
      'CT Scan':          'ct',
      'Mammography':      'mam',
      'MRI':              'mri',
      'Ultrasound (USG)': 'usg',
      'X-Ray':            'xr'
    };

    const key = labelMap[this.createForm.modality] ?? 'ct';
    const section = this.sections.find(s => s.key === key);

    if (section) {
      section.protocols.push({
        id: this.nextId++,
        name: this.createForm.name.trim(),
        protocolId: this.createForm.protocolId.trim(),
        duration: this.createForm.duration
      });
    }

    this.closeCreate();
  }
}
