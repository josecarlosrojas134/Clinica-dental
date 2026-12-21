import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { PatientConsent } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ConsentDetailModalComponent } from './consent-detail-modal.component';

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
    body_snapshot: 'Yo, Valentina Silva Morán, otorgo mi consentimiento.',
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

describe('ConsentDetailModalComponent', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  let fixture: ComponentFixture<ConsentDetailModalComponent>;
  let component: ConsentDetailModalComponent;
  let api: {
    getPatientConsentSignature: ReturnType<typeof vi.fn>;
    getPatientConsentDocument: ReturnType<typeof vi.fn>;
    deletePatientConsent: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    createObjectURL = vi.fn(() => 'blob:mock-url');
    revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      writable: true,
      configurable: true,
    });

    api = {
      getPatientConsentSignature: vi.fn(() => of(new Blob(['png'], { type: 'image/png' }))),
      getPatientConsentDocument: vi.fn(() => of(new Blob(['%PDF-1.4'], { type: 'application/pdf' }))),
      deletePatientConsent: vi.fn(() => of(void 0)),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ConsentDetailModalComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      value: originalCreateObjectURL,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: originalRevokeObjectURL,
      writable: true,
      configurable: true,
    });
  });

  function create(
    consent: PatientConsent,
    canEdit = true,
    isAdmin = false,
  ): void {
    fixture = TestBed.createComponent(ConsentDetailModalComponent);
    fixture.componentRef.setInput('consent', consent);
    fixture.componentRef.setInput('canEdit', canEdit);
    fixture.componentRef.setInput('isAdmin', isAdmin);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function buttonTexts(): string[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).map((button) => (button.textContent ?? '').replace(/\s+/g, ' ').trim());
  }

  function hasAction(label: string): boolean {
    return buttonTexts().some((text) => text.includes(label));
  }

  it('renders the immutable snapshot, status and draft notice', () => {
    create(makeConsent());

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Consentimiento informado para tratamiento odontológico');
    expect(text).toContain('Yo, Valentina Silva Morán, otorgo mi consentimiento.');
    expect(text).toContain('BORRADOR');
    expect(text).toContain('Pendiente de firma');
    expect(text).toContain('Sin firma en pantalla');
    expect(text).toContain('Sin documento escaneado');
    expect(api.getPatientConsentSignature).not.toHaveBeenCalled();
    expect(api.getPatientConsentDocument).not.toHaveBeenCalled();
  });

  it('loads authenticated evidence blobs and revokes object URLs on destroy', () => {
    create(
      makeConsent({
        status: 'SIGNED',
        status_display: 'Firmado',
        review_status: 'APPROVED',
        review_status_display: 'Aprobado',
        has_signature_image: true,
        has_scanned_document: true,
        scanned_document_name: 'escaneo.pdf',
        scanned_document_size: 2048,
        scanned_document_size_display: '2 KB',
        signature_method: 'PAD',
        signature_method_display: 'Firma en pantalla',
        signed_by_name: 'Valentina Silva Morán',
        signed_at: '2026-12-10T11:00:00-04:00',
        signature_image_url: '/api/patient-consents/10/signature/',
        scanned_document_url: '/api/patient-consents/10/document/',
        witness_name: 'Rosa Morán',
        witness_document_number: '4567890-CB',
        signed_recorded_by_name: 'Dra. Sofía Jenkins',
        notes: 'Firmado en consultorio',
      }),
    );

    expect(api.getPatientConsentSignature).toHaveBeenCalledWith(10);
    expect(api.getPatientConsentDocument).toHaveBeenCalledWith(10);
    expect(component.signatureUrl()).toBe('blob:mock-url');
    expect(component.documentUrl()).toBe('blob:mock-url');

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Firmado');
    expect(text).toContain('escaneo.pdf');
    expect(text).toContain('2 KB');
    expect(text).toContain('Rosa Morán');
    expect(text).toContain('Firmado en consultorio');
    expect(fixture.nativeElement.querySelector('img[alt="Firma del paciente"]')).toBeTruthy();

    fixture.destroy();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('previews image scans and downloads the document', () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    create(
      makeConsent({
        status: 'SIGNED',
        has_scanned_document: true,
        scanned_document_name: 'escaneo.png',
        scanned_document_size_display: '500 KB',
      }),
    );

    expect(component.isPdf()).toBe(false);
    expect(fixture.nativeElement.querySelector('img[alt="Documento escaneado"]')).toBeTruthy();

    component.downloadDocument();
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('shows evidence errors and allows retrying', () => {
    api.getPatientConsentSignature.mockReturnValue(
      throwError(() => ({ error: { detail: 'Firma no encontrada.' } })),
    );
    api.getPatientConsentDocument.mockReturnValue(
      throwError(() => ({ error: { detail: 'Documento no encontrado.' } })),
    );
    create(
      makeConsent({
        has_signature_image: true,
        has_scanned_document: true,
        scanned_document_name: 'escaneo.pdf',
      }),
    );

    expect(component.signatureError()).toBe('Firma no encontrada.');
    expect(component.documentError()).toBe('Documento no encontrado.');
    expect(component.signatureLoading()).toBe(false);
    expect(component.documentLoading()).toBe(false);
    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Firma no encontrada.');
    expect(text).toContain('Documento no encontrado.');

    api.getPatientConsentSignature.mockReturnValue(of(new Blob(['png'], { type: 'image/png' })));
    component.loadSignature();
    fixture.detectChanges();
    expect(component.signatureError()).toBe('');
    expect(component.signatureUrl()).toBe('blob:mock-url');
    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Firma no encontrada.');
  });

  it('shows only allowed actions for reception on a pending consent', () => {
    create(makeConsent(), false, false);

    expect(hasAction('Adjuntar escaneo')).toBe(true);
    expect(hasAction('Firmar')).toBe(false);
    expect(hasAction('Anular')).toBe(false);
    expect(hasAction('Eliminar')).toBe(false);
  });

  it('shows sign, void and attach but not delete for editors', () => {
    create(makeConsent(), true, false);

    expect(hasAction('Firmar')).toBe(true);
    expect(hasAction('Anular')).toBe(true);
    expect(hasAction('Adjuntar escaneo')).toBe(true);
    expect(hasAction('Eliminar')).toBe(false);
  });

  it('shows delete only to admins for pending consents', () => {
    create(makeConsent(), true, true);
    expect(hasAction('Eliminar')).toBe(true);

    create(makeConsent({ status: 'SIGNED', status_display: 'Firmado' }), true, true);
    expect(hasAction('Eliminar')).toBe(false);
    expect(hasAction('Firmar')).toBe(false);
    expect(hasAction('Adjuntar escaneo')).toBe(false);
    expect(hasAction('Anular')).toBe(true);
  });

  it('hides every action for a voided consent', () => {
    create(
      makeConsent({
        status: 'VOID',
        status_display: 'Anulado',
        voided_at: '2026-12-11T09:00:00-04:00',
        void_reason: 'Error en los datos del paciente.',
        voided_by_name: 'Dra. Sofía Jenkins',
      }),
      true,
      true,
    );

    expect(hasAction('Firmar')).toBe(false);
    expect(hasAction('Anular')).toBe(false);
    expect(hasAction('Adjuntar escaneo')).toBe(false);
    expect(hasAction('Eliminar')).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Error en los datos del paciente.');
    expect(text).toContain('Dra. Sofía Jenkins');
  });

  it('emits sign, attach, void and close requests', () => {
    create(makeConsent());
    const consent = component.consent();
    const events: string[] = [];
    component.signRequested.subscribe(() => events.push('sign'));
    component.attachRequested.subscribe(() => events.push('attach'));
    component.voidRequested.subscribe(() => events.push('void'));
    component.closed.subscribe(() => events.push('closed'));

    component.requestSign();
    component.requestAttach();
    component.requestVoid();
    component.close();
    component.onEscape();

    expect(events).toEqual(['sign', 'attach', 'void', 'closed', 'closed']);
    expect(component.consent()).toBe(consent);
  });

  it('does not emit actions that are not allowed', () => {
    create(makeConsent(), false, false);
    let emitted = 0;
    component.signRequested.subscribe(() => (emitted += 1));
    component.attachRequested.subscribe(() => (emitted += 1));
    component.voidRequested.subscribe(() => (emitted += 1));

    component.requestSign();
    component.requestVoid();

    expect(emitted).toBe(0);
  });

  it('deletes a pending consent only after confirmation', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    create(makeConsent(), true, true);
    const deleted: number[] = [];
    component.deleted.subscribe((id) => deleted.push(id));

    component.remove();
    expect(api.deletePatientConsent).not.toHaveBeenCalled();
    expect(deleted).toEqual([]);

    confirmSpy.mockReturnValue(true);
    component.remove();
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalled();
    expect(api.deletePatientConsent).toHaveBeenCalledWith(10);
    expect(deleted).toEqual([10]);
    expect(toast.show).toHaveBeenCalledWith('Consentimiento pendiente eliminado.');
    expect(component.deleting()).toBe(false);
  });

  it('shows an error when deletion fails', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.deletePatientConsent.mockReturnValue(
      throwError(() => ({ error: { detail: 'Solo administración puede eliminar borradores.' } })),
    );
    create(makeConsent(), true, true);

    component.remove();
    fixture.detectChanges();

    expect(component.actionError()).toBe('Solo administración puede eliminar borradores.');
    expect(component.deleting()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Solo administración puede eliminar borradores.',
    );
  });

  it('prints an escaped HTML document in a new window', () => {
    const fakeWindow = {
      document: {
        open: vi.fn(),
        write: vi.fn(),
        close: vi.fn(),
      },
      focus: vi.fn(),
      print: vi.fn(),
    };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow as unknown as Window);
    create(
      makeConsent({
        title: 'Consentimiento <especial> & "prueba"',
        body_snapshot: '<script>alert(1)</script>\nFirma del paciente',
      }),
    );

    component.print();

    expect(openSpy).toHaveBeenCalled();
    expect(fakeWindow.document.open).toHaveBeenCalled();
    expect(fakeWindow.document.close).toHaveBeenCalled();
    expect(fakeWindow.focus).toHaveBeenCalled();
    expect(fakeWindow.print).toHaveBeenCalled();
    const html = fakeWindow.document.write.mock.calls[0][0] as string;
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;especial&gt; &amp; &quot;prueba&quot;');
    expect(html).toContain('Firma del paciente');
    expect(html).toContain('BORRADOR');
    expect(html).not.toContain('<script>alert(1)</script>');
  });

  it('warns when the print window is blocked', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    create(makeConsent());

    component.print();

    expect(toast.show).toHaveBeenCalledWith(
      'Habilita las ventanas emergentes para imprimir.',
      'error',
    );
  });
});
