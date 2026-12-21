import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import {
  ConsentTemplate,
  Paginated,
  Patient,
  PatientConsent,
} from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ConsentCreateModalComponent } from './consent-create-modal.component';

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

const generalTemplate: ConsentTemplate = {
  id: 1,
  code: 'general',
  name: 'Consentimiento general odontológico',
  procedure_type: 'Tratamiento odontológico general',
  title: 'Consentimiento informado para tratamiento odontológico',
  body: '{notice}\nPaciente {{paciente}} documento {{documento}} procedimiento {{procedimiento}}.',
  version: 'Borrador 2026-12',
  review_status: 'DRAFT',
  review_status_display: 'Borrador (pendiente de revisión legal)',
  requires_witness: false,
  is_active: true,
  notes: '',
  created_by: 1,
  created_by_name: 'Dra. Sofía Jenkins',
  created_at: '2026-12-10T09:00:00-04:00',
  updated_at: '2026-12-10T09:00:00-04:00',
};

const implantTemplate: ConsentTemplate = {
  ...generalTemplate,
  id: 2,
  code: 'implantes',
  name: 'Consentimiento para implantes dentales',
  procedure_type: 'Implantes dentales',
  title: 'Consentimiento informado para implantes dentales',
  requires_witness: true,
};

const createdConsent = { id: 30, title: generalTemplate.title } as PatientConsent;

function page(results: ConsentTemplate[]): Paginated<ConsentTemplate> {
  return { count: results.length, next: null, previous: null, results };
}

describe('ConsentCreateModalComponent', () => {
  let fixture: ComponentFixture<ConsentCreateModalComponent>;
  let component: ConsentCreateModalComponent;
  let api: {
    getConsentTemplates: ReturnType<typeof vi.fn>;
    createPatientConsent: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      getConsentTemplates: vi.fn(() => of(page([generalTemplate, implantTemplate]))),
      createPatientConsent: vi.fn(() => of(createdConsent)),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ConsentCreateModalComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConsentCreateModalComponent);
    fixture.componentRef.setInput('patient', patient);
    fixture.componentRef.setInput('canEdit', true);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads active templates and shows the draft warning', () => {
    expect(api.getConsentTemplates).toHaveBeenCalledWith({ isActive: true });
    expect(component.templates().length).toBe(2);
    expect(component.loading()).toBe(false);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Consentimiento general odontológico');
    expect(text).toContain('Consentimiento para implantes dentales');
    expect(text).toContain('BORRADOR');
    expect(text).toContain('Requiere testigo');
    expect(text).toContain('Valentina Silva Morán');
  });

  it('shows the preview of the selected template with patient data', () => {
    component.selectTemplate(generalTemplate);
    fixture.detectChanges();

    expect(component.selectedTemplate()?.id).toBe(1);
    const preview = component.preview();
    expect(preview).toContain('Valentina Silva Morán');
    expect(preview).toContain('Cédula de Identidad 8541236-CB');
    expect(preview).toContain('Tratamiento odontológico general');
    expect(preview).not.toContain('{{');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Vista previa');
    expect(text).toContain('Pendiente de revisión legal');
  });

  it('shows an empty state when there are no active templates', () => {
    api.getConsentTemplates.mockReturnValue(of(page([])));
    component.loadTemplates();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No hay plantillas activas');
    const submit = (fixture.nativeElement as HTMLElement).querySelector(
      'button.btn-primary',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });

  it('shows a load error and retries', () => {
    api.getConsentTemplates.mockReturnValue(
      throwError(() => ({ error: { detail: 'Plantillas no disponibles.' } })),
    );
    component.loadTemplates();
    fixture.detectChanges();

    expect(component.loadError()).toBe('Plantillas no disponibles.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Plantillas no disponibles.');

    api.getConsentTemplates.mockReturnValue(of(page([generalTemplate])));
    component.loadTemplates();
    fixture.detectChanges();
    expect(component.templates().length).toBe(1);
    expect(component.loadError()).toBe('');
  });

  it('requires selecting a template before creating', () => {
    component.submit();
    fixture.detectChanges();

    expect(api.createPatientConsent).not.toHaveBeenCalled();
    expect(component.formError()).toContain('Selecciona la plantilla');
  });

  it('requires a witness name when the template demands it', () => {
    component.selectTemplate(implantTemplate);
    component.submit();
    fixture.detectChanges();

    expect(api.createPatientConsent).not.toHaveBeenCalled();
    expect(component.formError()).toContain('testigo');
  });

  it('creates the consent with the selected template and signer data', () => {
    const emitted: PatientConsent[] = [];
    component.created.subscribe((consent) => emitted.push(consent));

    component.selectTemplate(implantTemplate);
    component.signerRelationship.set('TUTOR');
    component.signerDocument.set('  C.I. 8541236-CB  ');
    component.witnessName.set('  Rosa Morán  ');
    component.witnessDocument.set(' 4567890-CB ');
    component.notes.set('  Paciente menor de edad  ');
    component.submit();
    fixture.detectChanges();

    expect(api.createPatientConsent).toHaveBeenCalledWith({
      patient: 1,
      template: 2,
      signer_relationship: 'TUTOR',
      signer_document_number: 'C.I. 8541236-CB',
      witness_name: 'Rosa Morán',
      witness_document_number: '4567890-CB',
      notes: 'Paciente menor de edad',
    });
    expect(emitted).toEqual([createdConsent]);
    expect(toast.show).toHaveBeenCalledWith('Consentimiento creado. Falta registrar la firma.');
    expect(component.saving()).toBe(false);
  });

  it('shows the API error when creation fails', () => {
    api.createPatientConsent.mockReturnValue(
      throwError(() => ({ error: { template: ['La plantilla no pertenece a la clínica.'] } })),
    );
    component.selectTemplate(generalTemplate);
    component.submit();
    fixture.detectChanges();

    expect(component.formError()).toBe('La plantilla no pertenece a la clínica.');
    expect(component.saving()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'La plantilla no pertenece a la clínica.',
    );
  });

  it('closes on cancel, escape and blocks closing while saving', () => {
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
