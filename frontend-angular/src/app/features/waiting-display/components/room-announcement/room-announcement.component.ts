import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-room-announcement',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './room-announcement.component.html',
  styleUrls: ['./room-announcement.component.css']
})
export class RoomAnnouncementComponent {
  @Input() room: any = null;
  @Input() activeToken: any = null;
  @Input() isWaitingOnly: boolean = false;

  get isCalled(): boolean {
    return Boolean(this.activeToken && this.activeToken.status === 'called');
  }

  get isActive(): boolean {
    return Boolean(!this.isCalled && this.activeToken && this.activeToken.status === 'active');
  }

  get isEmergency(): boolean {
    return Boolean(this.isCalled && this.activeToken?.priority === 'P1');
  }

  get roomName(): string {
    return this.room?.name || '';
  }

  get tokenNumber(): string {
    return this.activeToken ? (this.activeToken.token_number || this.activeToken.tokenNumber) : '';
  }
}
