import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';

import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { Appointment, AppointmentStatus, Professional, Treatment } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AppointmentCardComponent } from './appointment-card.component';
import { AppointmentModalComponent } from './appointment-modal.component';
import {
  addDays,
  agendaHours,
  dayNumber,
  formatHour,
  hourOf,
  longDate,
  monthLabel,
  todayIso,
  weekDays,
  weekdayShort,
} from './agenda.utils';

type AgendaView = 'day' | 'week';

@Component({
  selector: 'app-agenda-page',
  standalone: true,
  imports: [FormsModule, AppointmentCardComponent, AppointmentModalComponent],
  templateUrl: './agenda.page.html',
})
export class AgendaPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly view = signal<AgendaView>('day');
  readonly selectedDate = signal(todayIso());
  readonly appointments = signal<Appointment[]>([]);
  readonly professionals = signal<Professional[]>([]);
  readonly treatments = signal<Treatment[]>([]);
  readonly professionalFilter = signal<number | null>(null);

  readonly loading = signal(true);
  readonly error = signal('');

  readonly modalOpen = signal(false);
  readonly editing = signal<Appointment | null>(null);
  readonly modalDate = signal(todayIso());
  readonly modalTime = signal('09:00');

  readonly month = computed(() => monthLabel(this.selectedDate()));
  readonly selectedLabel = computed(() => longDate(this.selectedDate()));
  readonly isToday = computed(() => this.selectedDate() === todayIso());

  readonly weekStrip = computed(() =>
    weekDays(this.selectedDate()).map((date) => ({
      date,
      weekday: weekdayShort(date),
      number: dayNumber(date),
      isToday: date === todayIso(),
      isSelected: date === this.selectedDate(),
      count: this.appointments().filter((item) => item.start_at.slice(0, 10) === date).length,
    })),
  );

  readonly dayColumns = computed(() =>
    this.days().map((date) => ({
      date,
      weekday: weekdayShort(date),
      number: dayNumber(date),
      isToday: date === todayIso(),
      items: this.appointments().filter((item) => item.start_at.slice(0, 10) === date),
    })),
  );

  readonly hourRows = computed(() =>
    agendaHours().map((hour) => ({
      hour,
      label: formatHour(hour),
      items: this.appointments().filter((item) => hourOf(item.start_at) === hour),
    })),
  );

  readonly pendingCount = computed(
    () =>
      this.appointments().filter(
        (item) => item.status === 'SCHEDULED' || item.status === 'CONFIRMED',
      ).length,
  );

  readonly completedCount = computed(
    () => this.appointments().filter((item) => item.status === 'COMPLETED').length,
  );

  readonly noShowCount = computed(
    () => this.appointments().filter((item) => item.status === 'NO_SHOW').length,
  );

  private days(): string[] {
    return this.view() === 'day'
      ? [this.selectedDate()]
      : weekDays(this.selectedDate());
  }

  ngOnInit(): void {
    this.title.setTitle('Agenda de citas · DentiCare Pro');
    this.loadProfessionals();
    this.loadTreatments();
    this.loadAppointments();

    if (this.route.snapshot.queryParamMap.get('new') === '1') {
      this.openNew();
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    }
  }

  loadAppointments(): void {
    this.loading.set(true);
    this.error.set('');

    const professional = this.professionalFilter() ?? undefined;
    const weekStart = weekDays(this.selectedDate())[0];
    const params =
      this.view() === 'day'
        ? { date: this.selectedDate(), professional }
        : { start: weekStart, end: addDays(weekStart, 6), professional };

    this.api.getAppointments({ ...params, pageSize: 200 }).subscribe({
      next: (page) => {
        this.appointments.set(page.results);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  private loadProfessionals(): void {
    this.api.getProfessionals().subscribe({
      next: (page) => this.professionals.set(page.results),
      error: () => undefined,
    });
  }

  private loadTreatments(): void {
    this.api.getTreatments({ pageSize: 200 }).subscribe({
      next: (page) => this.treatments.set(page.results.filter((item) => item.is_active)),
      error: () => undefined,
    });
  }

  setView(view: AgendaView): void {
    if (this.view() === view) return;
    this.view.set(view);
    this.loadAppointments();
  }

  move(direction: -1 | 1): void {
    const step = this.view() === 'day' ? direction : direction * 7;
    this.selectedDate.set(addDays(this.selectedDate(), step));
    this.loadAppointments();
  }

  goToday(): void {
    this.selectedDate.set(todayIso());
    this.loadAppointments();
  }

  selectDate(date: string): void {
    this.selectedDate.set(date);
    if (this.view() === 'week') {
      this.view.set('day');
    }
    this.loadAppointments();
  }

  setProfessional(value: number | string | null): void {
    const id = value === null || value === '' ? null : Number(value);
    this.professionalFilter.set(id !== null && Number.isFinite(id) ? id : null);
    this.loadAppointments();
  }

  openNew(date = this.selectedDate(), time = '09:00'): void {
    this.editing.set(null);
    this.modalDate.set(date);
    this.modalTime.set(time);
    this.modalOpen.set(true);
  }

  openAt(hour: number): void {
    this.openNew(this.selectedDate(), formatHour(hour));
  }

  openEdit(appointment: Appointment): void {
    this.editing.set(appointment);
    this.modalDate.set(appointment.start_at.slice(0, 10));
    this.modalTime.set(appointment.start_at.slice(11, 16));
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editing.set(null);
  }

  onSaved(appointment: Appointment): void {
    const wasEditing = this.editing() !== null;
    this.closeModal();
    this.toast.show(
      wasEditing
        ? `Cita de ${appointment.patient_name} actualizada.`
        : `Cita de ${appointment.patient_name} agendada para el ${appointment.start_at.slice(11, 16)}.`,
    );
    this.loadAppointments();
  }

  onDeleted(): void {
    this.closeModal();
    this.toast.show('Cita eliminada.');
    this.loadAppointments();
  }

  changeStatus(event: { appointment: Appointment; status: AppointmentStatus }): void {
    this.api.updateAppointment(event.appointment.id, { status: event.status }).subscribe({
      next: (updated) => {
        this.appointments.update((list) =>
          list.map((item) => (item.id === updated.id ? updated : item)),
        );
        this.toast.show(`Cita de ${updated.patient_name}: ${updated.status_display}.`);
      },
      error: (error) => this.toast.show(apiErrorMessage(error), 'error'),
    });
  }
}
