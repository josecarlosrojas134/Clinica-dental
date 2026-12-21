import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { PatientConsent } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ConsentVoidModalComponent } from './consent-void-modal.component';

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
    status: 'SIGNED',
    status_display: 'Firmado',
    signature_method: 'PAD',
    signature_method_display: 'Firma en pantalla',
    signer_relationship: 'SELF',
    signer_relationship_display: 'Paciente',
    signed_by_name: 'Valentina Silva Morán',
    signer_document_number: '8541236-CB',
    signed_at: '2026-12-10T11:00:00-04:00',
    signature_image_url: null,
    has_signature_image: true,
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
    signed_recorded_by: 1,
    signed_recorded_by_name: 'Dra. Sofía Jenkins',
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

describe('ConsentVoidModalComponent', () => {
  let fixture: ComponentFixture<ConsentVoidModalComponent>;
  let component: ConsentVoidModalComponent;
  let api: { voidPatientConsent: ReturnType<typeof vi.fn> };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      voidPatientConsent: vi.fn(() =>
        of(makeConsent({ status: 'VOID', status_display: 'Anulado' })),
      ),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ConsentVoidModalComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConsentVoidModalComponent);
    fixture.componentRef.setInput('consent', makeConsent());
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders the warning and consent title', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Anular consentimiento');
    expect(text).toContain('Consentimiento informado para tratamiento odontológico');
    expect(text).toContain('no se elimina');
    expect(text).toContain('Motivo de la anulación');
  });

  it('requires a reason of at least five characters', () => {
    component.reason.set('  mal ');
    component.submit();
    fixture.detectChanges();

    expect(api.voidPatientConsent).not.toHaveBeenCalled();
    expect(component.error()).toContain('mínimo 5 caracteres');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('mínimo 5 caracteres');
  });

  it('voids the consent with a trimmed reason and emits the result', () => {
    const emitted: PatientConsent[] = [];
    component.voided.subscribe((consent) => emitted.push(consent));
    component.reason.set('  Error en los datos del paciente  ');
    component.submit();
    fixture.detectChanges();

    expect(api.voidPatientConsent).toHaveBeenCalledWith(
      10,
      'Error en los datos del paciente',
    );
    expect(emitted.length).toBe(1);
    expect(emitted[0].status).toBe('VOID');
    expect(toast.show).toHaveBeenCalledWith(
      'Consentimiento anulado. Se conserva en el historial.',
    );
    expect(component.saving()).toBe(false);
  });

  it('shows the API error when voiding fails', () => {
    api.voidPatientConsent.mockReturnValue(
      throwError(() => ({ error: { detail: 'El consentimiento ya está anulado.' } })),
    );
    component.reason.set('Motivo suficiente');
    component.submit();
    fixture.detectChanges();

    expect(component.error()).toBe('El consentimiento ya está anulado.');
    expect(component.saving()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'El consentimiento ya está anulado.',
    );
  });

  it('closes on cancel and escape unless saving', () => {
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
