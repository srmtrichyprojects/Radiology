import { Component, OnInit, OnDestroy, ElementRef, QueryList, ViewChildren, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-otp-verification',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './otp-verification.component.html',
  styleUrls: ['../login/login.component.css', '../forgot-password/forgot-password.component.css', './otp-verification.component.css'],
})
export class OtpVerificationComponent implements OnInit, OnDestroy {
  private router = inject(Router);

  @ViewChildren('otpInput') inputElements!: QueryList<ElementRef<HTMLInputElement>>;

  otp: string[] = ['', '', '', '', '', ''];
  error = '';
  countdown = 30;
  private timerId: any = null;

  ngOnInit(): void {
    this.startCountdown();
  }

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  private startCountdown(): void {
    this.countdown = 30;
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => {
      if (this.countdown > 0) {
        this.countdown--;
      } else {
        clearInterval(this.timerId);
      }
    }, 1000);
  }

  onInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const val = input.value;
    if (!/^\d*$/.test(val)) {
      this.otp[index] = '';
      return;
    }

    this.otp[index] = val ? val.slice(-1) : '';
    this.error = '';

    if (val && index < 5) {
      const inputs = this.inputElements.toArray();
      inputs[index + 1]?.nativeElement.focus();
    }
  }

  onKeyDown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && !this.otp[index] && index > 0) {
      const inputs = this.inputElements.toArray();
      inputs[index - 1]?.nativeElement.focus();
    }
  }

  onSubmit(): void {
    if (this.otp.some((digit) => digit === '')) {
      this.error = 'Please enter all 6 digits.';
      return;
    }
    this.router.navigate(['/reset-password']);
  }

  onResend(): void {
    if (this.countdown === 0) {
      this.otp = ['', '', '', '', '', ''];
      this.error = '';
      this.startCountdown();
      const inputs = this.inputElements.toArray();
      inputs[0]?.nativeElement.focus();
    }
  }
}
