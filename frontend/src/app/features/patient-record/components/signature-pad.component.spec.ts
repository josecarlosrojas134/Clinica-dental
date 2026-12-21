import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { SignaturePadComponent } from './signature-pad.component';

function fakeContext(): CanvasRenderingContext2D {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
  } as unknown as CanvasRenderingContext2D;
}

function pointer(overrides: Partial<PointerEvent> = {}): PointerEvent {
  return {
    clientX: 20,
    clientY: 30,
    pointerId: 1,
    preventDefault: vi.fn(),
    ...overrides,
  } as unknown as PointerEvent;
}

describe('SignaturePadComponent', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SignaturePadComponent] }).compileComponents();
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    HTMLCanvasElement.prototype.toBlob = originalToBlob;
  });

  function createWithContext(context: CanvasRenderingContext2D | null): {
    fixture: ComponentFixture<SignaturePadComponent>;
    component: SignaturePadComponent;
  } {
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => context,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const fixture = TestBed.createComponent(SignaturePadComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('creates safely when a 2D context is unavailable', async () => {
    const { fixture, component } = createWithContext(null);

    expect(() => {
      component.start(pointer());
      component.move(pointer({ clientX: 40 }));
      component.end(pointer());
      component.clear();
    }).not.toThrow();
    expect(component.hasInk()).toBe(false);
    expect(await component.exportBlob()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Firma aquí');
  });

  it('marks ink while drawing and clears the pad', () => {
    const context = fakeContext();
    const { fixture, component } = createWithContext(context);

    component.start(pointer({ clientX: 10, clientY: 10 }));
    component.move(pointer({ clientX: 25, clientY: 35 }));
    expect(component.hasInk()).toBe(true);
    expect(context.stroke).toHaveBeenCalled();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Firma aquí');

    component.end(pointer());
    component.clear();
    expect(component.hasInk()).toBe(false);
    expect(context.clearRect).toHaveBeenCalled();
  });

  it('exports a white-background PNG blob when there is ink', async () => {
    const context = fakeContext();
    const { component } = createWithContext(context);
    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback) => {
      callback(new Blob(['png'], { type: 'image/png' }));
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    expect(await component.exportBlob()).toBeNull();

    component.start(pointer());
    component.move(pointer({ clientX: 50, clientY: 60 }));
    const blob = await component.exportBlob();

    expect(blob).toBeInstanceOf(Blob);
    expect(blob?.type).toBe('image/png');
    expect(context.fillRect).toHaveBeenCalled();
    expect(context.drawImage).toHaveBeenCalled();
  });

  it('returns null when toBlob is not supported', async () => {
    const { component } = createWithContext(fakeContext());
    HTMLCanvasElement.prototype.toBlob = undefined as unknown as typeof HTMLCanvasElement.prototype.toBlob;

    component.start(pointer());
    component.move(pointer({ clientX: 50, clientY: 60 }));

    expect(await component.exportBlob()).toBeNull();
  });
});
