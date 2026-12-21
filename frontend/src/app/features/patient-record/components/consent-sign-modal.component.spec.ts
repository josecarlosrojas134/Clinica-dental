import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { PatientConsent } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ConsentSignModalComponent } from './consent-sign-modal.component';

function makeConsent(overrides: Partial<PatientConsent> = {}): PatientConsent {
  return {
    id: 10,
    patient: 1,
    patient_name: 'Valentina Silva Morán',
    patient_document: '8541236-CB',
    template: 1,
    template_code: 'general',
    template_name: 'Consentimiento general odontológico',
    title: 'Consentimiento informado para tratamiento odontológico',
    procedure_type: 'Tratamiento odontológico general',
    body_snapshot: 'Texto inmutable.',
    version: 'Borrador 2026-12',
    review_status: 'DRAFT',
    review_status_display: 'Borrador (pendiente de revisión legal)',
    requires_witness: false,
    status: 'PENDING',
    status_display: 'Pendiente de firma',
    signature_method: 'NONE',
    signature_method_display: 'Sin firmar',
    signer_relationship: 'SELF',
    signer_relationship_display: 'Paciente',
    signed_by_name: '',
    signer_document_number: '',
    signed_at: null,
    signature_image_url: null,
    has_signature_image: false,
    scanned_document_url: null,
    has_scanned_document: false,
    scanned_document_name: '',
    scanned_document_size: 0,
    scanned_document_size_display: '0 B',
    witness_name: '',
    witness_document_number: '',
    notes: '',
    created_by: 1,
    created_by_name: 'Dra. Sofía Jenkins',
    signed_recorded_by: null,
    signed_recorded_by_name: '',
    voided_at: null,
    voided_by: null,
    voided_by_name: '',
    void_reason: '',
    is_demo: false,
    created_at: '2026-12-10T10:00:00-04:00',
    updated_at: '2026-12-10T10:00:00-04:00',
    ...overrides,
  };
}

function fileInputEvent(file: File): Event {
  const input = document.createElement('input');
  input.type = 'file';
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  return { target: input } as unknown as Event;
}

function setPad(component: ConsentSignModalComponent, blob: Blob | null): void {
  (
    component as unknown as {
      pad?: { exportBlob: () => Promise<Blob | null> };
    }
  ).pad = { exportBlob: vi.fn().mockResolvedValue(blob) };
}

describe('ConsentSignModalComponent', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  let fixture: ComponentFixture<ConsentSignModalComponent>;
  let component: ConsentSignModalComponent;
  let api: {
    signPatientConsent: ReturnType<typeof vi.fn>;
    attachConsentDocument: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  function createComponent(consent: PatientConsent, mode: 'sign' | 'attach' = 'sign'): void {
    fixture = TestBed.createComponent(ConsentSignModalComponent);
    fixture.componentRef.setInput('consent', consent);
    fixture.componentRef.setInput('mode', mode);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => null,
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    api = {
      signPatientConsent: vi.fn(() => of(makeConsent({ status: 'SIGNED' }))),
      attachConsentDocument: vi.fn(() => of(makeConsent({ status: 'SIGNED' }))),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ConsentSignModalComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    createComponent(makeConsent());
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it('prefills signer data from the consent in sign mode', () => {
    expect(component.mode()).toBe('sign');
    expect(component.isAttach).toBe(false);
    expect(component.method()).toBe('pad');
    expect(component.signedByName()).toBe('Valentina Silva Morán');
    expect(component.signerRelationship()).toBe('SELF');

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Firma del consentimiento');
    expect(text).toContain('Firma en pantalla');
    expect(text).toContain('Documento escaneado');
    expect(text).toContain('BORRADOR');
    expect(fixture.nativeElement.querySelector('app-signature-pad')).toBeTruthy();
  });

  it('uses scan-only capture in attach mode', () => {
    createComponent(makeConsent(), 'attach');

    expect(component.isAttach).toBe(true);
    expect(component.method()).toBe('scan');
    expect(fixture.nativeElement.querySelector('app-signature-pad')).toBeNull();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Recepción · adjuntar escaneo');
    expect(text).toContain('Adjuntar escaneo');
  });

  it('signs with the drawn signature pad', async () => {
    const consent = makeConsent();
    createComponent(consent);
    setPad(component, new Blob(['png'], { type: 'image/png' }));
    component.signerRelationship.set('SELF');
    component.signerDocument.set('  C.I. 8541236-CB ');
    component.notes.set('  Firmó en consultorio ');
    const emitted: PatientConsent[] = [];
    component.signed.subscribe((value) => emitted.push(value));

    await component.submit();
    fixture.detectChanges();

    expect(api.signPatientConsent).toHaveBeenCalledTimes(1);
    const [id, payload] = api.signPatientConsent.mock.calls[0] as [
      number,
      {
        signed_by_name: string;
        signer_relationship: string;
        signer_document_number: string;
        notes: string;
        signature_image: File;
        scanned_document: File | null;
      },
    ];
    expect(id).toBe(10);
    expect(payload.signed_by_name).toBe('Valentina Silva Morán');
    expect(payload.signer_relationship).toBe('SELF');
    expect(payload.signer_document_number).toBe('C.I. 8541236-CB');
    expect(payload.notes).toBe('Firmó en consultorio');
    expect(payload.signature_image).toBeInstanceOf(File);
    expect(payload.signature_image.name).toBe('firma-paciente.png');
    expect(payload.scanned_document).toBeNull();
    expect(emitted.length).toBe(1);
    expect(emitted[0].status).toBe('SIGNED');
    expect(toast.show).toHaveBeenCalledWith('Consentimiento firmado correctamente.');
  });

  it('requires ink or a valid pad export before signing', async () => {
    setPad(component, null);
    await component.submit();
    fixture.detectChanges();

    expect(api.signPatientConsent).not.toHaveBeenCalled();
    expect(component.formError()).toContain('Dibuja la firma');
    expect(component.saving()).toBe(false);
  });

  it('requires the signer name', async () => {
    setPad(component, new Blob(['png'], { type: 'image/png' }));
    component.signedByName.set('   ');
    await component.submit();

    expect(api.signPatientConsent).not.toHaveBeenCalled();
    expect(component.formError()).toContain('nombre completo');
  });

  it('requires a witness when the consent demands it', async () => {
    createComponent(makeConsent({ requires_witness: true }));
    setPad(component, new Blob(['png'], { type: 'image/png' }));
    await component.submit();
    fixture.detectChanges();

    expect(api.signPatientConsent).not.toHaveBeenCalled();
    expect(component.formError()).toContain('testigo');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nombre del testigo');

    component.witnessName.set('Rosa Morán');
    component.witnessDocument.set('4567890-CB');
    await component.submit();
    expect(api.signPatientConsent).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        witness_name: 'Rosa Morán',
        witness_document_number: '4567890-CB',
      }),
    );
  });

  it('validates and signs with a scanned document', async () => {
    component.setMethod('scan');
    fixture.detectChanges();
    expect(component.method()).toBe('scan');
    expect(fixture.nativeElement.querySelector('app-signature-pad')).toBeNull();

    component.onScanSelected(fileInputEvent(new File(['exe'], 'virus.exe')));
    expect(component.scanFile()).toBeNull();
    expect(component.scanError()).toContain('Formato no permitido');

    await component.submit();
    expect(api.signPatientConsent).not.toHaveBeenCalled();

    const scan = new File(['%PDF-1.4'], 'consentimiento.pdf', { type: 'application/pdf' });
    component.onScanSelected(fileInputEvent(scan));
    expect(component.scanFile()).toBe(scan);
    expect(component.scanError()).toBe('');

    await component.submit();
    fixture.detectChanges();

    const [, payload] = api.signPatientConsent.mock.calls[0] as [
      number,
      { signature_image: File | null; scanned_document: File },
    ];
    expect(payload.signature_image).toBeNull();
    expect(payload.scanned_document).toBe(scan);
    expect(toast.show).toHaveBeenCalledWith('Consentimiento firmado correctamente.');
  });

  it('attaches a scanned document in attach mode', async () => {
    createComponent(makeConsent(), 'attach');
    const emitted: PatientConsent[] = [];
    component.signed.subscribe((value) => emitted.push(value));

    await component.submit();
    expect(api.attachConsentDocument).not.toHaveBeenCalled();
    expect(component.formError()).toContain('Selecciona');

    const scan = new File(['%PDF-1.4'], 'escaneo.pdf', { type: 'application/pdf' });
    component.onScanSelected(fileInputEvent(scan));
    component.signedByName.set('Valentina Silva Morán');
    await component.submit();
    fixture.detectChanges();

    expect(api.attachConsentDocument).toHaveBeenCalledWith(10, {
      signed_by_name: 'Valentina Silva Morán',
      signer_relationship: 'SELF',
      signer_document_number: '',
      witness_name: '',
      witness_document_number: '',
      notes: '',
      scanned_document: scan,
    });
    expect(emitted.length).toBe(1);
    expect(toast.show).toHaveBeenCalledWith('Escaneo adjuntado. El consentimiento quedó firmado.');
  });

  it('clears the selected scan file', () => {
    component.setMethod('scan');
    fixture.detectChanges();
    const scan = new File(['png'], 'scan.png', { type: 'image/png' });
    component.onScanSelected(fileInputEvent(scan));
    expect(component.scanFile()).toBe(scan);

    component.clearScan();
    expect(component.scanFile()).toBeNull();
    expect(component.scanError()).toBe('');
  });

  it('shows API errors and re-enables the form', async () => {
    api.signPatientConsent.mockReturnValue(
      throwError(() => ({ error: { detail: 'El documento escaneado no es una imagen válida.' } })),
    );
    component.setMethod('scan');
    component.onScanSelected(
      fileInputEvent(new File(['png'], 'scan.png', { type: 'image/png' })),
    );
    await component.submit();
    fixture.detectChanges();

    expect(component.formError()).toBe('El documento escaneado no es una imagen válida.');
    expect(component.saving()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'El documento escaneado no es una imagen válida.',
    );
  });

  it('formats file sizes and closes unless saving', () => {
    expect(component.formatSize(2048)).toBe('2 KB');

    let closed = 0;
    component.closed.subscribe(() => (closed += 1));
    component.close();
    component.onEscape();
    expect(closed).toBe(2);

    component.saving.set(true);
    component.close();
    component.onEscape();
    expect(closed).toBe(2);
  });
});
