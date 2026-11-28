import { Component, Input, ElementRef, ViewChild, AfterViewInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import QRCode from 'qrcode';

@Component({
  selector: 'app-qr-code',
  standalone: true,
  imports: [CommonModule],
  template: `<canvas #canvas class="qr-canvas"></canvas>`,
  styles: [
    `
      :host {
        display: inline-block;
      }
      .qr-canvas {
        display: block;
        border-radius: 8px;
      }
    `,
  ],
})
export class QrCodeComponent implements AfterViewInit, OnChanges {
  @Input() value = '';
  @Input() size = 140;

  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  ngAfterViewInit(): void {
    this.renderQr();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] || changes['size']) {
      this.renderQr();
    }
  }

  private renderQr(): void {
    if (!this.canvasRef?.nativeElement || !this.value) return;
    QRCode.toCanvas(this.canvasRef.nativeElement, this.value, {
      width: this.size,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).catch((err) => {
      console.warn('QR code rendering failed:', err);
    });
  }
}
