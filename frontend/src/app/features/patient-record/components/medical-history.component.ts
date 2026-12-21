import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import { DateTimePipe } from '../../../core/format.pipes';
import {
  BloodType,
  MedicalHistory,
  MedicalHistoryPayload,
} from '../../../core/models';
import { ToastService } from '../../../core/toast.service';

interface MedicalHistoryForm {
  blood_type: BloodType | '';
  emergency_contact_name: string;
  emergency_contact_phone: string;
  chief_complaint: string;
  current_illness: string;
  personal_pathological_history: string;
  family_history: string;
  surgical_history: string;
  medications: string;
  allergies: string;
  habits: string;
  blood_pressure: string;
  heart_rate: number | null;
  respiratory_rate: number | null;
  temperature: number | null;
  oxygen_saturation: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  observations: string;
}

type NumericField =
  | 'heart_rate'
  | 'respiratory_rate'
  | 'temperature'
  | 'oxygen_saturation'
  | 'weight_kg'
  | 'height_cm';

interface NumericRule {
  key: NumericField;
  label: string;
  min: number;
  max: number;
  unit: string;
}

const NUMERIC_RULES: NumericRule[] = [
  { key: 'heart_rate', label: 'La frecuencia cardíaca', min: 30, max: 220, unit: 'lpm' },
  { key: 'respiratory_rate', label: 'La frecuencia respiratoria', min: 5, max: 60, unit: 'rpm' },
  { key: 'temperature', label: 'La temperatura', min: 30, max: 45, unit: ' °C' },
  { key: 'oxygen_saturation', label: 'La saturación de oxígeno', min: 50, max: 100, unit: '%' },
  { key: 'weight_kg', label: 'El peso', min: 1, max: 400, unit: 'kg' },
  { key: 'height_cm', label: 'La talla', min: 30, max: 250, unit: 'cm' },
];

function numberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function emptyForm(): MedicalHistoryForm {
  return {
    blood_type: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    chief_complaint: '',
    current_illness: '',
    personal_pathological_history: '',
    family_history: '',
    surgical_history: '',
    medications: '',
    allergies: '',
    habits: '',
    blood_pressure: '',
    heart_rate: null,
    respiratory_rate: null,
    temperature: null,
    oxygen_saturation: null,
    weight_kg: null,
    height_cm: null,
    observations: '',
  };
}

function formFromHistory(history: MedicalHistory): MedicalHistoryForm {
  return {
    blood_type: history.blood_type,
    emergency_contact_name: history.emergency_contact_name,
    emergency_contact_phone: history.emergency_contact_phone,
    chief_complaint: history.chief_complaint,
    current_illness: history.current_illness,
    personal_pathological_history: history.personal_pathological_history,
    family_history: history.family_history,
    surgical_history: history.surgical_history,
    medications: history.medications,
    allergies: history.allergies,
    habits: history.habits,
    blood_pressure: history.blood_pressure,
    heart_rate: numberOrNull(history.heart_rate),
    respiratory_rate: numberOrNull(history.respiratory_rate),
    temperature: numberOrNull(history.temperature),
    oxygen_saturation: numberOrNull(history.oxygen_saturation),
    weight_kg: numberOrNull(history.weight_kg),
    height_cm: numberOrNull(history.height_cm),
    observations: history.observations,
  };
}

@Component({
  selector: 'app-medical-history',
  standalone: true,
  imports: [FormsModule, DateTimePipe],
  templateUrl: './medical-history.component.html',
})
export class MedicalHistoryComponent implements OnInit {
  readonly patientId = input.required<number>();
  readonly canEdit = input(true);

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly history = signal<MedicalHistory | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly form = signal<MedicalHistoryForm>(emptyForm());

  readonly bloodTypes: { value: BloodType | ''; label: string }[] = [
    { value: '', label: 'Sin registrar' },
    { value: 'A+', label: 'A+' },
    { value: 'A-', label: 'A-' },
    { value: 'B+', label: 'B+' },
    { value: 'B-', label: 'B-' },
    { value: 'AB+', label: 'AB+' },
    { value: 'AB-', label: 'AB-' },
    { value: 'O+', label: 'O+' },
    { value: 'O-', label: 'O-' },
    { value: 'UNKNOWN', label: 'No informado' },
  ];

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getMedicalHistories({ patient: this.patientId() }).subscribe({
      next: (page) => {
        this.history.set(page.results[0] ?? null);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(error));
      },
    });
  }

  openCreate(): void {
    if (!this.canEdit()) return;
    this.form.set(emptyForm());
    this.formError.set('');
    this.editing.set(true);
  }

  openEdit(): void {
    if (!this.canEdit()) return;
    const history = this.history();
    if (!history) {
      this.openCreate();
      return;
    }
    this.form.set(formFromHistory(history));
    this.formError.set('');
    this.editing.set(true);
  }

  cancelEdit(): void {
    if (this.saving()) return;
    this.editing.set(false);
    this.formError.set('');
  }

  patch<K extends keyof MedicalHistoryForm>(key: K, value: MedicalHistoryForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  patchNumber(key: NumericField, value: number | string | null): void {
    this.form.update((current) => ({ ...current, [key]: numberOrNull(value) }));
  }

  save(): void {
    if (!this.canEdit() || this.saving()) return;
    const form = this.form();
    const validationError = this.validateForm(form);
    if (validationError) {
      this.formError.set(validationError);
      return;
    }

    const payload = this.buildPayload(form);
    const existing = this.history();
    this.saving.set(true);
    this.formError.set('');

    const request = existing
      ? this.api.updateMedicalHistory(existing.id, payload)
      : this.api.createMedicalHistory({ ...payload, patient: this.patientId() });

    request.subscribe({
      next: (history) => {
        this.history.set(history);
        this.editing.set(false);
        this.saving.set(false);
        this.toast.show(
          existing ? 'Historia clínica actualizada.' : 'Historia clínica registrada.',
        );
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error));
      },
    });
  }

  private validateForm(form: MedicalHistoryForm): string | null {
    for (const rule of NUMERIC_RULES) {
      const value = form[rule.key];
      if (value !== null && (value < rule.min || value > rule.max)) {
        return `${rule.label} debe estar entre ${rule.min} y ${rule.max}${rule.unit}.`;
      }
    }
    return null;
  }

  private buildPayload(form: MedicalHistoryForm): MedicalHistoryPayload {
    return {
      blood_type: form.blood_type,
      emergency_contact_name: form.emergency_contact_name.trim(),
      emergency_contact_phone: form.emergency_contact_phone.trim(),
      chief_complaint: form.chief_complaint.trim(),
      current_illness: form.current_illness.trim(),
      personal_pathological_history: form.personal_pathological_history.trim(),
      family_history: form.family_history.trim(),
      surgical_history: form.surgical_history.trim(),
      medications: form.medications.trim(),
      allergies: form.allergies.trim(),
      habits: form.habits.trim(),
      blood_pressure: form.blood_pressure.trim(),
      heart_rate: form.heart_rate,
      respiratory_rate: form.respiratory_rate,
      temperature: form.temperature,
      oxygen_saturation: form.oxygen_saturation,
      weight_kg: form.weight_kg,
      height_cm: form.height_cm,
      observations: form.observations.trim(),
    };
  }
}
