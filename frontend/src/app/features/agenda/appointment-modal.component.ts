import { Component, HostListener, OnInit, inject, input, output, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import {
  Appointment,
  AppointmentPayload,
  AppointmentStatus,
  Patient,
  Professional,
  Treatment,
} from '../../core/models';
import { isoDateTime } from './agenda.utils';

interface SelectedPatient {
  id: number;
  name: string;
  document: string;
}

@Component({
  selector: 'app-appointment-modal',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './appointment-modal.component.html',
})
export class AppointmentModalComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly appointment = input<Appointment | null>(null);
  readonly initialDate = input.required<string>();
  readonly initialTime = input<string>('09:00');
  readonly professionals = input<Professional[]>([]);
  readonly treatments = input<Treatment[]>([]);

  readonly closed = output<void>();
  readonly saved = output<Appointment>();
  readonly deleted = output<number>();

  readonly patientQuery = new FormControl('', { nonNullable: true });
  readonly results = signal<Patient[]>([]);
  readonly searching = signal(false);
  readonly dropdownOpen = signal(false);
  readonly selectedPatient = signal<SelectedPatient | null>(null);

  readonly professionalId = signal<number | null>(null);
  readonly treatmentId = signal<number | null>(null);
  readonly date = signal('');
  readonly time = signal('09:00');
  readonly duration = signal(30);
  readonly status = signal<AppointmentStatus>('SCHEDULED');
  readonly notes = signal('');

  readonly saving = signal(false);
  readonly removing = signal(false);
  readonly error = signal('');

  readonly statusOptions: { value: AppointmentStatus; label: string }[] = [
    { value: 'SCHEDULED', label: 'Agendada' },
    { value: 'CONFIRMED', label: 'Confirmada' },
    { value: 'IN_PROGRESS', label: 'En atención' },
    { value: 'COMPLETED', label: 'Atendida' },
    { value: 'NO_SHOW', label: 'No asistió' },
    { value: 'CANCELLED', label: 'Cancelada' },
  ];

  constructor() {
    this.patientQuery.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((query) => this.searchPatients(query));
  }

  ngOnInit(): void {
    const appointment = this.appointment();
    if (appointment) {
      this.selectedPatient.set({
        id: appointment.patient,
        name: appointment.patient_name,
        document: appointment.patient_document,
      });
      this.professionalId.set(appointment.professional);
      this.treatmentId.set(appointment.treatment);
      this.date.set(appointment.start_at.slice(0, 10));
      this.time.set(appointment.start_at.slice(11, 16));
      this.duration.set(appointment.duration_minutes);
      this.status.set(appointment.status);
      this.notes.set(appointment.notes);
    } else {
      this.date.set(this.initialDate());
      this.time.set(this.initialTime());
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.saving() || this.removing()) return;
    if (this.dropdownOpen()) {
      this.dropdownOpen.set(false);
      return;
    }
    this.closed.emit();
  }

  private searchPatients(query: string): void {
    const term = query.trim();
    if (term.length < 2) {
      this.results.set([]);
      this.searching.set(false);
      return;
    }
    this.searching.set(true);
    this.dropdownOpen.set(true);
    this.api.getPatients({ search: term, pageSize: 6, isActive: true }).subscribe({
      next: (page) => {
        this.results.set(page.results);
        this.searching.set(false);
      },
      error: () => {
        this.results.set([]);
        this.searching.set(false);
      },
    });
  }

  openDropdown(): void {
    if (this.patientQuery.value.trim().length >= 2) {
      this.dropdownOpen.set(true);
    }
  }

  closeDropdown(): void {
    this.dropdownOpen.set(false);
  }

  selectPatient(patient: Patient): void {
    this.selectedPatient.set({
      id: patient.id,
      name: patient.full_name,
      document: patient.document_number,
    });
    this.patientQuery.setValue('', { emitEvent: false });
    this.results.set([]);
    this.dropdownOpen.set(false);
    this.error.set('');
  }

  clearPatient(): void {
    this.selectedPatient.set(null);
  }

  onTreatmentChange(value: string): void {
    const id = value ? Number(value) : null;
    this.treatmentId.set(id);
    if (!id) return;
    const treatment = this.treatments().find((item) => item.id === id);
    if (treatment && treatment.duration_minutes > 0) {
      this.duration.set(treatment.duration_minutes);
    }
  }

  numberValue(value: string | number | null): number | null {
    return value === '' || value === null || value === undefined ? null : Number(value);
  }

  save(): void {
    const patient = this.selectedPatient();
    if (!patient) {
      this.error.set('Selecciona un paciente para la cita.');
      return;
    }
    if (!this.date() || !this.time()) {
      this.error.set('La fecha y la hora son obligatorias.');
      return;
    }
    if (!this.duration() || this.duration() < 5) {
      this.error.set('La duración debe ser de al menos 5 minutos.');
      return;
    }

    const payload: AppointmentPayload = {
      patient: patient.id,
      professional: this.professionalId(),
      treatment: this.treatmentId(),
      start_at: isoDateTime(this.date(), this.time()),
      duration_minutes: Number(this.duration()),
      status: this.status(),
      notes: this.notes().trim(),
    };

    this.saving.set(true);
    this.error.set('');
    const editing = this.appointment();
    const request = editing
      ? this.api.updateAppointment(editing.id, payload)
      : this.api.createAppointment(payload);

    request.subscribe({
      next: (appointment) => {
        this.saving.set(false);
        this.saved.emit(appointment);
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  remove(): void {
    const appointment = this.appointment();
    if (!appointment) return;
    if (!window.confirm(`¿Eliminar la cita de ${appointment.patient_name}?`)) return;

    this.removing.set(true);
    this.error.set('');
    this.api.deleteAppointment(appointment.id).subscribe({
      next: () => {
        this.removing.set(false);
        this.deleted.emit(appointment.id);
      },
      error: (error) => {
        this.removing.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  close(): void {
    if (this.saving() || this.removing()) return;
    this.closed.emit();
  }
}
