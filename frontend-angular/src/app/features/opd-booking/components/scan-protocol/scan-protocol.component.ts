import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Protocol } from '../../../../core/models';

@Component({
  selector: 'app-scan-protocol',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './scan-protocol.component.html',
  styleUrl: './scan-protocol.component.css',
})
export class ScanProtocolComponent {
  @Input() protocols: Protocol[] = [];
  @Input() selectedProtocol: string | null = null;
  @Input() selectedModality: string | null = null;
  @Output() selectProtocol = new EventEmitter<string>();
}
