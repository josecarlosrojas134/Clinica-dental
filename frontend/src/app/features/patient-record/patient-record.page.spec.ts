import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Paginated, Patient, User } from '../../core/models';
import { PatientRecordPage } from './patient-record.page';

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
  medical_notes: 'Paciente con leve ansiedad.',
  is_active: true,
};

function userWith(role: User['role']): User {
  return {
    id: 1,
    email: `${role.toLowerCase()}@denticare.bo`,
    full_name: 'Usuario de Prueba',
    role,
    role_display: role,
    phone: '',
    avatar_url: '',
    clinic: 1,
    professional: null,
  };
}

function emptyPage(): Paginated<never> {
  return { count: 0, next: null, previous: null, results: [] };
}

describe('PatientRecordPage', () => {
  let fixture: ComponentFixture<PatientRecordPage>;
  let component: PatientRecordPage;
  let api: {
    getPatient: ReturnType<typeof vi.fn>;
    getMedicalHistories: ReturnType<typeof vi.fn>;
    getPatientConsents: ReturnType<typeof vi.fn>;
    getClinicalNotes: ReturnType<typeof vi.fn>;
    getConsentTemplates: ReturnType<typeof vi.fn>;
  };
  let userSignal: ReturnType<typeof signal<User | null>>;
  let title: { setTitle: ReturnType<typeof vi.fn> };
  let routeId: string | null;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [PatientRecordPage],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: api },
        { provide: AuthService, useValue: { user: userSignal } },
        { provide: Title, useValue: title },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? routeId : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PatientRecordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    api = {
      getPatient: vi.fn(() => of(patient)),
      getMedicalHistories: vi.fn(() => of(emptyPage())),
      getPatientConsents: vi.fn(() => of(emptyPage())),
      getClinicalNotes: vi.fn(() => of(emptyPage())),
      getConsentTemplates: vi.fn(() => of(emptyPage())),
    };
    userSignal = signal<User | null>(userWith('DENTIST'));
    title = { setTitle: vi.fn() };
    routeId = '1';
  });

  it('loads the patient and renders the summary and tabs', async () => {
    await setup();

    expect(api.getPatient).toHaveBeenCalledWith(1);
    expect(api.getMedicalHistories).toHaveBeenCalledWith({ patient: 1 });
    expect(component.loading()).toBe(false);
    expect(component.patient()?.full_name).toBe('Valentina Silva Morán');
    expect(title.setTitle).toHaveBeenCalledWith('Valentina Silva Morán · Ficha clínica · DentiCare Pro');

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';
    expect(text).toContain('Valentina Silva Morán');
    expect(text).toContain('Cédula de Identidad 8541236-CB');
    expect(text).toContain('32 años');
    expect(text).toContain('Caja Petrolera de Salud');
    expect(text).toContain('Alergia: Penicilina');
    expect(text).toContain('Paciente con leve ansiedad.');
    expect(element.querySelectorAll('button[role="tab"]').length).toBe(3);
    expect(element.querySelector('app-medical-history')).toBeTruthy();
    expect(text).not.toContain('Modo consulta · recepción');
  });

  it('allows editing for dentists and admins', async () => {
    await setup();
    expect(component.canEdit()).toBe(true);
    expect(component.isAdmin()).toBe(false);

    userSignal.set(userWith('ADMIN'));
    fixture.detectChanges();
    expect(component.role()).toBe('ADMIN');
    expect(component.canEdit()).toBe(true);
    expect(component.isAdmin()).toBe(true);
  });

  it('shows read-only notice for reception', async () => {
    userSignal.set(userWith('RECEPTION'));
    await setup();

    expect(component.canEdit()).toBe(false);
    expect(component.isAdmin()).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Modo consulta · recepción');
    expect(text).toContain('Solo lectura');
  });

  it('switches between history, consents and clinical notes tabs', async () => {
    await setup();
    const element = fixture.nativeElement as HTMLElement;

    component.setTab('consents');
    fixture.detectChanges();
    expect(component.activeTab()).toBe('consents');
    expect(api.getPatientConsents).toHaveBeenCalledWith({ patient: 1 });
    expect(element.querySelector('app-patient-consents')).toBeTruthy();
    expect(element.querySelector('app-medical-history')).toBeNull();
    expect(element.textContent).toContain('Consentimientos informados');

    component.setTab('notes');
    fixture.detectChanges();
    expect(api.getClinicalNotes).toHaveBeenCalledWith({ patient: 1 });
    expect(element.querySelector('app-clinical-notes')).toBeTruthy();
    expect(element.querySelector('app-patient-consents')).toBeNull();

    component.setTab('history');
    fixture.detectChanges();
    expect(element.querySelector('app-medical-history')).toBeTruthy();
  });

  it('shows an error when the patient cannot be loaded and retries', async () => {
    api.getPatient.mockReturnValue(
      throwError(() => ({ error: { detail: 'No tienes acceso a este paciente.' } })),
    );
    await setup();

    expect(component.loading()).toBe(false);
    expect(component.patient()).toBeNull();
    expect(component.loadError()).toBe('No tienes acceso a este paciente.');
    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No se pudo cargar la ficha clínica');
    expect(text).toContain('No tienes acceso a este paciente.');

    api.getPatient.mockReturnValue(of(patient));
    component.loadPatient();
    fixture.detectChanges();

    expect(component.loadError()).toBe('');
    expect(component.patient()?.id).toBe(1);
    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Valentina Silva Morán');
  });

  it('shows a not-found message when the route id is invalid', async () => {
    routeId = null;
    await setup();

    expect(api.getPatient).not.toHaveBeenCalled();
    expect(component.loading()).toBe(false);
    expect(component.loadError()).toBe('Paciente no encontrado.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Paciente no encontrado.');
  });
});
