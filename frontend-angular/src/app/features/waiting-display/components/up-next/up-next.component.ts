import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-up-next',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './up-next.component.html',
  styleUrls: ['./up-next.component.css']
})
export class UpNextComponent {
  @Input() tokens: any[] = [];

  get displayTokens(): any[] {
    return (this.tokens || []).slice(0, 4);
  }

  getTokenNumber(t: any): string {
    return t.token_number || t.tokenNumber || '';
  }
}
