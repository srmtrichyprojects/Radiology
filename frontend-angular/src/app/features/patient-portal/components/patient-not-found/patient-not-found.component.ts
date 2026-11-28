import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-patient-not-found',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './patient-not-found.component.html',
  styleUrls: ['./patient-not-found.component.css']
})
export class PatientNotFoundComponent {
  @Input() token: string = '';
  @Output() selectToken = new EventEmitter<string>();

  inputToken: string = '';

  handleSearch(e: Event) {
    e.preventDefault();
    if (this.inputToken.trim()) {
      this.selectToken.emit(this.inputToken.trim());
    }
  }

  onSelectSample(tok: string) {
    this.selectToken.emit(tok);
  }

  goBack() {
    window.history.back();
  }
}
