import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

type TabKey = 'incoming' | 'active' | 'sent' | 'all';

interface NotifTab {
  key: TabKey;
  label: string;
  count: number;
}

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.scss']
})
export class NotificationsComponent {

  activeTab: TabKey = 'incoming';

  tabs: NotifTab[] = [
    { key: 'incoming', label: 'Incoming for You',    count: 0 },
    { key: 'active',   label: 'Active Consultation', count: 0 },
    { key: 'sent',     label: 'Sent by You',         count: 0 },
    { key: 'all',      label: 'All Requests',        count: 0 },
  ];

  selectTab(key: TabKey): void {
    this.activeTab = key;
  }

  isActive(key: TabKey): boolean {
    return this.activeTab === key;
  }
}
