import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { MedicalHistory, Paginated } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { MedicalHistoryComponent } from './medical-history.component';

const baseHistory: MedicalHistory = {
  id: 5,
  patient: 1,
  patient_name: 'Valentina Silva Morán',
  patient_document: '8541236-CB',
  blood_type: 'O+',
  blood_type_display: 'O+',
  emergency_contact_name: 'Rosa Morán',
  emergency_contact_phone: '59170099999',
  chief_complaint: 'Dolor pieza 16',
  current_illness: 'Sensibilidad a la percusión',
  personal_pathological_history: 'Sin antecedentes',
  family_history: 'Diabetes materna',
  surgical_history: 'Apendicectomía',
  medications: 'Ibuprofeno 400 mg',
  allergies: 'Penicilina',
  habits: 'No fuma',
  blood_pressure: '110/70',
  heart_rate: 72,
  respiratory_rate: 16,
  temperature: '36.5',
  oxygen_saturation: 98,
  weight_kg: '62.0',
  height_cm: '165.0',
  observations: 'Paciente colaboradora',
  created_by: 1,
  created_by_name: 'Dra. Sofía Jenkins',
  updated_by: 1,
  updated_by_name: 'Dra. Sofía Jenkins',
  is_demo: false,
  created_at: '2026-12-10T10:00:00-04:00',
  updated_at: '2026-12-10T10:00:00-04:00',
};

function page(results: MedicalHistory[]): Paginated<MedicalHistory> {
  return { count: results.length, next: null, previous: null, results };
}

describe('MedicalHistoryComponent', () => {
  let fixture: ComponentFixture<MedicalHistoryComponent>;
  let component: MedicalHistoryComponent;
  let api: {
    getMedicalHistories: ReturnType<typeof vi.fn>;
    createMedicalHistory: ReturnType<typeof vi.fn>;
    updateMedicalHistory: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      getMedicalHistories: vi.fn(() => of(page([baseHistory]))),
      createMedicalHistory: vi.fn((payload) =>
        of({ ...baseHistory, id: 8, ...payload, chief_complaint: payload.chief_complaint }),
      ),
      updateMedicalHistory: vi.fn((_id, payload) => of({ ...baseHistory, ...payload })),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [MedicalHistoryComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryComponent);
    fixture.componentRef.setInput('patientId', 1);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads and renders the medical history', () => {
    expect(api.getMedicalHistories).toHaveBeenCalledWith({ patient: 1 });
    expect(component.history()?.id).toBe(5);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Dolor pieza 16');
    expect(text).toContain('Penicilina');
    expect(text).toContain('Rosa Morán');
    expect(text).toContain('72 lpm');
    expect(text).toContain('36.5 °C');
    expect(text).toContain('Dra. Sofía Jenkins');
  });

  it('renders read-only mode for reception and blocks editing', () => {
    fixture.componentRef.setInput('canEdit', false);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Solo lectura');
    expect(text).not.toContain('Editar historia');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    component.openCreate();
    component.openEdit();
    fixture.detectChanges();
    expect(component.editing()).toBe(false);
  });

  it('creates a history for a patient without one', () => {
    api.getMedicalHistories.mockReturnValue(of(page([])));
    component.loadHistory();
    fixture.detectChanges();

    const emptyText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(emptyText).toContain('Aún no se registró la historia clínica');

    component.openCreate();
    fixture.detectChanges();
    component.patch('chief_complaint', '  Control general  ');
    component.patch('blood_pressure', ' 120/80 ');
    component.patchNumber('heart_rate', '68');
    component.patchNumber('temperature', '36.4');
    component.patchNumber('weight_kg', '');
    component.patch('allergies', '  Látex ');
    component.save();
    fixture.detectChanges();

    expect(api.createMedicalHistory).toHaveBeenCalledWith({
      patient: 1,
      blood_type: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
      chief_complaint: 'Control general',
      current_illness: '',
      personal_pathological_history: '',
      family_history: '',
      surgical_history: '',
      medications: '',
      allergies: 'Látex',
      habits: '',
      blood_pressure: '120/80',
      heart_rate: 68,
      respiratory_rate: null,
      temperature: 36.4,
      oxygen_saturation: null,
      weight_kg: null,
      height_cm: null,
      observations: '',
    });
    expect(component.history()?.id).toBe(8);
    expect(component.editing()).toBe(false);
    expect(toast.show).toHaveBeenCalledWith('Historia clínica registrada.');
  });

  it('updates an existing history', () => {
    component.openEdit();
    fixture.detectChanges();
    expect(component.form().chief_complaint).toBe('Dolor pieza 16');
    expect(component.form().heart_rate).toBe(72);

    component.patch('observations', '  Evolución favorable  ');
    component.save();

    expect(api.updateMedicalHistory).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ observations: 'Evolución favorable', heart_rate: 72 }),
    );
    expect(component.history()?.observations).toBe('Evolución favorable');
    expect(toast.show).toHaveBeenCalledWith('Historia clínica actualizada.');
  });

  it('rejects out-of-range vital signs before calling the API', () => {
    component.openEdit();
    component.patchNumber('heart_rate', '300');
    component.save();
    fixture.detectChanges();

    expect(api.updateMedicalHistory).not.toHaveBeenCalled();
    expect(component.formError()).toContain('frecuencia cardíaca');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('frecuencia cardíaca');

    component.patchNumber('heart_rate', '72');
    component.patchNumber('oxygen_saturation', '20');
    component.save();
    expect(api.updateMedicalHistory).not.toHaveBeenCalled();
    expect(component.formError()).toContain('saturación de oxígeno');
  });

  it('cancels edition without saving', () => {
    component.openEdit();
    component.patch('chief_complaint', 'Cambio sin guardar');
    component.cancelEdit();
    fixture.detectChanges();

    expect(component.editing()).toBe(false);
    expect(api.updateMedicalHistory).not.toHaveBeenCalled();
    expect(component.history()?.chief_complaint).toBe('Dolor pieza 16');
  });

  it('shows the API error when loading fails and retries', () => {
    api.getMedicalHistories.mockReturnValue(
      throwError(() => ({ error: { detail: 'Sin conexión con el servidor.' } })),
    );
    component.loadHistory();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.loadError()).toBe('Sin conexión con el servidor.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sin conexión con el servidor.');

    api.getMedicalHistories.mockReturnValue(of(page([baseHistory])));
    component.loadHistory();
    fixture.detectChanges();
    expect(component.history()?.id).toBe(5);
    expect(component.loadError()).toBe('');
  });

  it('shows the API error when saving fails', () => {
    api.updateMedicalHistory.mockReturnValue(
      throwError(() => ({ error: { heart_rate: ['Valor inválido.'] } })),
    );
    component.openEdit();
    component.save();
    fixture.detectChanges();

    expect(component.saving()).toBe(false);
    expect(component.editing()).toBe(true);
    expect(component.formError()).toBe('Valor inválido.');
  });
});
