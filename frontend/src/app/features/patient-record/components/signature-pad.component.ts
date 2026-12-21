import {
  AfterViewInit,
  Component,
  ElementRef,
  ViewChild,
  signal,
} from '@angular/core';

interface Point {
  x: number;
  y: number;
}

const FALLBACK_WIDTH = 600;
const FALLBACK_HEIGHT = 220;
const INK_COLOR = '#0b1c30';

@Component({
  selector: 'app-signature-pad',
  standalone: true,
  templateUrl: './signature-pad.component.html',
})
export class SignaturePadComponent implements AfterViewInit {
  @ViewChild('canvas') private canvasRef?: ElementRef<HTMLCanvasElement>;

  readonly hasInk = signal(false);

  private context: CanvasRenderingContext2D | null = null;
  private drawing = false;
  private lastPoint: Point | null = null;

  ngAfterViewInit(): void {
    this.setupCanvas();
  }

  private setupCanvas(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;

    let context: CanvasRenderingContext2D | null = null;
    try {
      context = canvas.getContext('2d');
    } catch {
      context = null;
    }
    if (!context) return;

    const ratio =
      typeof window !== 'undefined' && window.devicePixelRatio
        ? window.devicePixelRatio
        : 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || FALLBACK_WIDTH;
    const height = rect.height || FALLBACK_HEIGHT;

    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineWidth = 2.2;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = INK_COLOR;
    context.fillStyle = INK_COLOR;
    context.clearRect(0, 0, width, height);

    this.context = context;
  }

  private pointFromEvent(event: PointerEvent): Point | null {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || FALLBACK_WIDTH;
    const height = rect.height || FALLBACK_HEIGHT;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return {
      x: Math.min(Math.max(x, 0), width),
      y: Math.min(Math.max(y, 0), height),
    };
  }

  start(event: PointerEvent): void {
    if (!this.context) return;
    event.preventDefault();

    const canvas = this.canvasRef?.nativeElement;
    if (canvas && typeof canvas.setPointerCapture === 'function') {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Algunos navegadores no permiten capturar el puntero; el trazo sigue funcionando.
      }
    }

    this.drawing = true;
    const point = this.pointFromEvent(event);
    this.lastPoint = point;
    if (!point) return;

    this.context.beginPath();
    this.context.arc(point.x, point.y, 1.2, 0, Math.PI * 2);
    this.context.fill();
  }

  move(event: PointerEvent): void {
    if (!this.drawing || !this.context) return;
    event.preventDefault();

    const point = this.pointFromEvent(event);
    if (!point) return;

    const previous = this.lastPoint;
    if (previous) {
      this.context.beginPath();
      this.context.moveTo(previous.x, previous.y);
      this.context.lineTo(point.x, point.y);
      this.context.stroke();
    }
    this.lastPoint = point;
    this.hasInk.set(true);
  }

  end(event?: PointerEvent): void {
    if (!this.drawing) return;
    this.drawing = false;
    this.lastPoint = null;

    const canvas = this.canvasRef?.nativeElement;
    if (canvas && event && typeof canvas.releasePointerCapture === 'function') {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignorar si el puntero ya no está capturado.
      }
    }
  }

  clear(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (canvas && this.context) {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width || FALLBACK_WIDTH;
      const height = rect.height || FALLBACK_HEIGHT;
      this.context.clearRect(0, 0, width, height);
    }
    this.hasInk.set(false);
    this.drawing = false;
    this.lastPoint = null;
  }

  /**
   * Exporta el trazo como PNG con fondo blanco. Devuelve `null` cuando no hay
   * firma o cuando el entorno no soporta canvas (por ejemplo, jsdom en tests).
   */
  async exportBlob(): Promise<Blob | null> {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || !this.hasInk()) return null;

    let output: HTMLCanvasElement;
    try {
      output = document.createElement('canvas');
    } catch {
      return null;
    }

    output.width = canvas.width || FALLBACK_WIDTH;
    output.height = canvas.height || FALLBACK_HEIGHT;

    let context: CanvasRenderingContext2D | null = null;
    try {
      context = output.getContext('2d');
    } catch {
      context = null;
    }
    if (!context || typeof output.toBlob !== 'function') return null;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, output.width, output.height);
    context.drawImage(canvas, 0, 0);

    return new Promise<Blob | null>((resolve) => {
      try {
        output.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  }
}
