import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { Patient, PatientPayload } from '../../core/models';
import { ToastService } from '../../core/toast.service';

interface PatientForm {
  first_name: string;
  last_name: string;
  document_type: 'CI' | 'NIT' | 'PASSPORT';
  document_number: string;
  birth_date: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  insurance_provider: string;
  insurance_discount_percent: number;
  allergies: string;
  medical_notes: string;
  is_active: boolean;
}

function emptyForm(): PatientForm {
  return {
    first_name: '',
    last_name: '',
    document_type: 'CI',
    document_number: '',
    birth_date: '',
    phone: '',
    email: '',
    address: '',
    city: 'Cochabamba',
    insurance_provider: '',
    insurance_discount_percent: 0,
    allergies: '',
    medical_notes: '',
    is_active: true,
  };
}

@Component({
  selector: 'app-patients-page',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, RouterLink],
  templateUrl: './patients.page.html',
})
export class PatientsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);

  readonly patients = signal<Patient[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly total = signal(0);
  readonly withInsurance = computed(
    () => this.patients().filter((patient) => patient.insurance_provider.trim().length > 0).length,
  );
  readonly withAllergies = computed(
    () => this.patients().filter((patient) => patient.allergies.trim().length > 0).length,
  );

  readonly modalOpen = signal(false);
  readonly editing = signal<Patient | null>(null);
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly form = signal<PatientForm>(emptyForm());

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.load());
  }

  ngOnInit(): void {
    this.title.setTitle('Pacientes · DentiCare Pro');
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getPatients({ search: this.searchControl.value, pageSize: 100 }).subscribe({
      next: (page) => {
        this.patients.set(page.results);
        this.total.set(page.count);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(error));
      },
    });
  }

  openNew(): void {
    this.editing.set(null);
    this.form.set(emptyForm());
    this.formError.set('');
    this.modalOpen.set(true);
  }

  openEdit(patient: Patient): void {
    this.editing.set(patient);
    this.form.set({
      first_name: patient.first_name,
      last_name: patient.last_name,
      document_type: patient.document_type,
      document_number: patient.document_number,
      birth_date: patient.birth_date ?? '',
      phone: patient.phone,
      email: patient.email,
      address: patient.address,
      city: patient.city,
      insurance_provider: patient.insurance_provider,
      insurance_discount_percent: Number(patient.insurance_discount_percent),
      allergies: patient.allergies,
      medical_notes: patient.medical_notes,
      is_active: patient.is_active,
    });
    this.formError.set('');
    this.modalOpen.set(true);
  }

  closeModal(): void {
    if (this.saving()) return;
    this.modalOpen.set(false);
  }

  patch<K extends keyof PatientForm>(key: K, value: PatientForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  save(): void {
    const form = this.form();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      this.formError.set('Los nombres y apellidos son obligatorios.');
      return;
    }
    if (!form.document_number.trim()) {
      this.formError.set('El documento de identidad (C.I.) es obligatorio.');
      return;
    }

    const payload: PatientPayload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      document_type: form.document_type,
      document_number: form.document_number.trim(),
      birth_date: form.birth_date || null,
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      insurance_provider: form.insurance_provider.trim(),
      insurance_discount_percent: Number(form.insurance_discount_percent) || 0,
      allergies: form.allergies.trim(),
      medical_notes: form.medical_notes.trim(),
      is_active: form.is_active,
    };

    this.saving.set(true);
    this.formError.set('');
    const editing = this.editing();
    const request = editing
      ? this.api.updatePatient(editing.id, payload)
      : this.api.createPatient(payload);

    request.subscribe({
      next: (patient) => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.show(
          editing
            ? `Paciente ${patient.full_name} actualizado.`
            : `Paciente ${patient.full_name} registrado.`,
        );
        this.load();
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error));
      },
    });
  }

  toggleActive(patient: Patient): void {
    this.api.updatePatient(patient.id, { is_active: !patient.is_active }).subscribe({
      next: () => {
        this.toast.show(
          patient.is_active
            ? `${patient.full_name} marcado como inactivo.`
            : `${patient.full_name} reactivado.`,
        );
        this.load();
      },
      error: (error) => this.toast.show(apiErrorMessage(error), 'error'),
    });
  }

  whatsappLink(patient: Patient): string {
    const phone = patient.phone.replace(/\D/g, '');
    const message = `Hola ${patient.first_name}, le escribimos de la clínica dental.`;
    return phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      : '';
  }
}
