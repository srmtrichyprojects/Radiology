import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-action-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './action-panel.component.html',
  styleUrls: ['./action-panel.component.css']
})
export class ActionPanelComponent {
  @Input() disabled: { call?: boolean; start?: boolean; complete?: boolean; noShow?: boolean } = {};
  @Input() isOnBioBreak: boolean = false;

  @Output() call = new EventEmitter<void>();
  @Output() start = new EventEmitter<void>();
  @Output() complete = new EventEmitter<void>();
  @Output() noShow = new EventEmitter<void>();
  @Output() break = new EventEmitter<void>();
}
