import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Patient } from '../../../../core/models';

@Component({
  selector: 'app-recent-patients',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './recent-patients.component.html',
  styleUrl: './recent-patients.component.css',
})
export class RecentPatientsComponent {
  @Input() patients: Patient[] = [];
  @Output() selectPatient = new EventEmitter<Patient>();

  private avatarColors = [
    '#7986cb', '#4db6ac', '#f48fb1', '#ffb74d',
    '#81c784', '#9575cd', '#4fc3f7', '#e57373',
    '#aed581', '#ba68c8', '#64b5f6', '#ff8a65',
  ];

  getAvatarColor(name: string): string {
    if (!name) return this.avatarColors[0];
    const code = name.charCodeAt(0);
    return this.avatarColors[code % this.avatarColors.length];
  }

  getInitial(name: string): string {
    return name ? name.charAt(0).toUpperCase() : '?';
  }
}
