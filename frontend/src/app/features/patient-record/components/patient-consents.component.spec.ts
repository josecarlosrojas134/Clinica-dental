import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { Paginated, Patient, PatientConsent } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { PatientConsentsComponent } from './patient-consents.component';

const patient: Patient = {
  id: 1,
  clinic: 1,
  first_name: 'Valentina',
  last_name: 'Silva Morán',
  full_name: 'Valentina Silva Morán',
  initials: 'VS',
  document_type: 'CI',
  document_type_display: 'Cédula de Identidad',
  document_number: '8541236-CB',
  birth_date: '1994-03-18',
  age: 32,
  phone: '59170012345',
  email: 'valentina@example.com',
  address: 'Av. América #123',
  city: 'Cochabamba',
  insurance_provider: 'Caja Petrolera de Salud',
  insurance_discount_percent: 15,
  allergies: 'Penicilina',
  medical_notes: '',
  is_active: true,
};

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
    body_snapshot: 'Texto inmutable del consentimiento.',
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

function page(results: PatientConsent[]): Paginated<PatientConsent> {
  return { count: results.length, next: null, previous: null, results };
}

describe('PatientConsentsComponent', () => {
  let fixture: ComponentFixture<PatientConsentsComponent>;
  let component: PatientConsentsComponent;
  let api: {
    getPatientConsents: ReturnType<typeof vi.fn>;
    getConsentTemplates: ReturnType<typeof vi.fn>;
    createPatientConsent: ReturnType<typeof vi.fn>;
    signPatientConsent: ReturnType<typeof vi.fn>;
    attachConsentDocument: ReturnType<typeof vi.fn>;
    voidPatientConsent: ReturnType<typeof vi.fn>;
    deletePatientConsent: ReturnType<typeof vi.fn>;
    getPatientConsentSignature: ReturnType<typeof vi.fn>;
    getPatientConsentDocument: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      getPatientConsents: vi.fn(() =>
        of(
          page([
            makeConsent(),
            makeConsent({
              id: 11,
              status: 'SIGNED',
              status_display: 'Firmado',
              signature_method: 'PAD',
              signature_method_display: 'Firma en pantalla',
              signed_by_name: 'Valentina Silva Morán',
              signed_at: '2026-12-10T11:00:00-04:00',
              has_signature_image: true,
            }),
          ]),
        ),
      ),
      getConsentTemplates: vi.fn(() => of({ count: 0, next: null, previous: null, results: [] })),
      createPatientConsent: vi.fn(),
      signPatientConsent: vi.fn(),
      attachConsentDocument: vi.fn(),
      voidPatientConsent: vi.fn(),
      deletePatientConsent: vi.fn(),
      getPatientConsentSignature: vi.fn(),
      getPatientConsentDocument: vi.fn(),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [PatientConsentsComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PatientConsentsComponent);
    fixture.componentRef.setInput('patient', patient);
    fixture.componentRef.setInput('canEdit', true);
    fixture.componentRef.setInput('isAdmin', false);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads consents for the patient and renders statuses and draft notice', () => {
    expect(api.getPatientConsents).toHaveBeenCalledWith({ patient: 1 });
    expect(component.consents().length).toBe(2);
    expect(component.pendingCount()).toBe(1);
    expect(component.signedCount()).toBe(1);
    expect(component.hasDraft()).toBe(true);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Consentimiento informado para tratamiento odontológico');
    expect(text).toContain('Pendiente de firma');
    expect(text).toContain('Firmado');
    expect(text).toContain('BORRADOR');
    expect(text).toContain('Nuevo consentimiento');
  });

  it('hides creation actions for reception', () => {
    fixture.componentRef.setInput('canEdit', false);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Nuevo consentimiento');

    component.openCreate();
    fixture.detectChanges();
    expect(component.modal()).toBeNull();
  });

  it('shows the empty state and lets editors create the first consent', () => {
    api.getPatientConsents.mockReturnValue(of(page([])));
    component.loadConsents();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aún no hay consentimientos');
    expect(text).toContain('Crear el primer consentimiento');
  });

  it('shows the API error and retries loading', () => {
    api.getPatientConsents.mockReturnValue(
      throwError(() => ({ error: { detail: 'Sin conexión con el servidor.' } })),
    );
    component.loadConsents();
    fixture.detectChanges();

    expect(component.loadError()).toBe('Sin conexión con el servidor.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sin conexión con el servidor.');

    api.getPatientConsents.mockReturnValue(of(page([makeConsent()])));
    component.loadConsents();
    fixture.detectChanges();
    expect(component.consents().length).toBe(1);
    expect(component.loadError()).toBe('');
  });

  it('opens the create modal and adds the created consent opening its detail', () => {
    component.openCreate();
    fixture.detectChanges();
    expect(component.modal()).toEqual({ type: 'create' });
    expect(fixture.nativeElement.querySelector('app-consent-create-modal')).toBeTruthy();

    const created = makeConsent({ id: 20 });
    component.onCreated(created);
    fixture.detectChanges();

    expect(component.consents()[0].id).toBe(20);
    expect(component.modal()).toEqual({ type: 'detail', id: 20 });
    expect(fixture.nativeElement.querySelector('app-consent-detail-modal')).toBeTruthy();
  });

  it('opens the detail and routes sign, attach and void requests', () => {
    const pending = component.consents()[0];
    component.openDetail(pending);
    fixture.detectChanges();
    expect(component.modal()).toEqual({ type: 'detail', id: 10 });
    const detailText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(detailText).toContain('Texto inmutable del consentimiento.');

    component.onSignRequested(pending);
    fixture.detectChanges();
    expect(component.modal()).toEqual({ type: 'sign', id: 10 });
    expect(fixture.nativeElement.querySelector('app-consent-sign-modal')).toBeTruthy();

    component.onAttachRequested(pending);
    fixture.detectChanges();
    expect(component.modal()).toEqual({ type: 'attach', id: 10 });

    component.onVoidRequested(pending);
    fixture.detectChanges();
    expect(component.modal()).toEqual({ type: 'void', id: 10 });
    expect(fixture.nativeElement.querySelector('app-consent-void-modal')).toBeTruthy();
  });

  it('replaces consents after signing or voiding and removes deleted ones', () => {
    const pending = component.consents()[0];
    const signed = { ...pending, status: 'SIGNED' as const, status_display: 'Firmado' };
    component.onSigned(signed);
    fixture.detectChanges();
    expect(component.consents()[0].status).toBe('SIGNED');
    expect(component.modal()).toEqual({ type: 'detail', id: 10 });

    const voided = { ...pending, status: 'VOID' as const, status_display: 'Anulado' };
    component.onVoided(voided);
    fixture.detectChanges();
    expect(component.consents()[0].status).toBe('VOID');
    expect(component.modal()).toEqual({ type: 'detail', id: 10 });

    component.onDeleted(10);
    fixture.detectChanges();
    expect(component.consents().some((consent) => consent.id === 10)).toBe(false);
    expect(component.modal()).toBeNull();
  });

  it('closes the modal on close', () => {
    component.openDetail(component.consents()[0]);
    component.closeModal();
    expect(component.modal()).toBeNull();
  });

  it('maps statuses to badge classes and icons', () => {
    expect(component.statusClass('SIGNED')).toContain('mint');
    expect(component.statusClass('VOID')).toContain('coral');
    expect(component.statusClass('PENDING')).toContain('amber');
    expect(component.statusIcon('SIGNED')).toBe('verified');
    expect(component.statusIcon('VOID')).toBe('block');
    expect(component.statusIcon('PENDING')).toBe('pending_actions');
  });
});
