import { Injectable } from '@angular/core';
import { Observable, timer } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';

/**
 * Formats a Date object into 12-hour digital clock format: "hh:mm:ss AM/PM".
 * Ensures hours, minutes, and seconds are always 2 digits with leading zeros.
 * Example: "03:35:41 PM"
 */
export function formatDigitalClock(date: Date = new Date()): string {
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, '0');
  return `${strHours}:${minutes}:${seconds} ${ampm}`;
}

@Injectable({
  providedIn: 'root',
})
export class ClockService {
  /**
   * Continuous stream of formatted time strings updating every 1000 milliseconds.
   * Uses shareReplay(1) with refCount so the single timer starts only when subscribed
   * and tears down automatically when no active subscribers remain.
   */
  readonly currentTime$: Observable<string> = timer(0, 1000).pipe(
    map(() => this.getCurrentTime()),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  /**
   * Synchronously returns the current formatted local time string.
   */
  public getCurrentTime(): string {
    return formatDigitalClock(new Date());
  }
}
