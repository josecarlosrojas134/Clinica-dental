import { NgClass } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import { Appointment, AppointmentStatus } from '../../core/models';
import { endTimeOf, timeOf } from './agenda.utils';

const CARD_TONE: Record<AppointmentStatus, string> = {
  SCHEDULED: 'border-l-primary bg-surface-lowest',
  CONFIRMED: 'border-l-mint bg-mint-soft/50',
  IN_PROGRESS: 'border-l-amber bg-amber-soft',
  COMPLETED: 'border-l-mint-dark bg-surface-low',
  NO_SHOW: 'border-l-coral bg-coral-soft/60',
  CANCELLED: 'border-l-outline-soft bg-surface-low opacity-70',
};

const PILL_TONE: Record<AppointmentStatus, string> = {
  SCHEDULED: 'bg-surface-high text-primary',
  CONFIRMED: 'bg-mint-soft text-mint-dark',
  IN_PROGRESS: 'bg-amber-soft text-amber-dark',
  COMPLETED: 'bg-mint-soft text-mint-dark',
  NO_SHOW: 'bg-coral-soft text-coral-dark',
  CANCELLED: 'bg-surface-high text-muted',
};

@Component({
  selector: 'app-appointment-card',
  standalone: true,
  imports: [NgClass],
  template: `
    <div
      class="group w-full cursor-pointer rounded-lg border border-l-4 border-surface-high/70 text-left shadow-sm transition hover:shadow-lift"
      [ngClass]="[tone(), compact() ? 'px-2 py-1.5' : 'px-3 py-2']"
      (click)="edit.emit(appointment())"
      role="button"
      tabindex="0"
      (keydown.enter)="edit.emit(appointment())"
    >
      @if (compact()) {
        <p class="truncate text-[10px] font-bold tabular-nums text-ink">
          {{ startTime() }}–{{ endTime() }}
        </p>
        <p class="truncate text-[11px] font-semibold leading-tight text-ink">
          {{ appointment().patient_name }}
        </p>
        <p class="truncate text-[10px] leading-tight text-muted">
          {{ appointment().status_display }} · {{ appointment().duration_minutes }} min
        </p>
      } @else {
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-[11px] font-bold tabular-nums text-ink">
              {{ startTime() }} – {{ endTime() }}
              <span class="ml-1 font-medium text-muted">· {{ appointment().duration_minutes }} min</span>
            </p>
            <p class="truncate text-[12px] font-semibold text-ink">{{ appointment().patient_name }}</p>
            @if (appointment().treatment_name) {
              <p class="truncate text-[11px] text-muted">{{ appointment().treatment_name }}</p>
            }
          </div>
          <span class="pill shrink-0" [ngClass]="pillTone()">{{ appointment().status_display }}</span>
        </div>

        <div class="mt-1.5 flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5 text-[11px] text-muted">
            <span class="h-2 w-2 shrink-0 rounded-full" [style.background]="appointment().professional_color"></span>
            <span class="truncate">{{ appointment().professional_name ?? 'Sin profesional' }}</span>
            @if (appointment().notes) {
              <span class="truncate">· {{ appointment().notes }}</span>
            }
          </div>
          <div class="no-print flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
            @if (appointment().status !== 'COMPLETED') {
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded-md text-mint-dark hover:bg-mint-soft"
                title="Marcar como atendida"
                (click)="quick('COMPLETED', $event)"
              >
                <span class="material-symbols-outlined text-[16px]">check_circle</span>
              </button>
            }
            @if (appointment().status !== 'NO_SHOW') {
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded-md text-coral-dark hover:bg-coral-soft"
                title="Marcar como no asistió"
                (click)="quick('NO_SHOW', $event)"
              >
                <span class="material-symbols-outlined text-[16px]">person_off</span>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class AppointmentCardComponent {
  readonly appointment = input.required<Appointment>();
  readonly compact = input(false);

  readonly edit = output<Appointment>();
  readonly changeStatus = output<{ appointment: Appointment; status: AppointmentStatus }>();

  readonly tone = computed(() => CARD_TONE[this.appointment().status]);
  readonly pillTone = computed(() => PILL_TONE[this.appointment().status]);
  readonly startTime = computed(() => timeOf(this.appointment().start_at));
  readonly endTime = computed(() => endTimeOf(this.appointment().end_at));

  quick(status: AppointmentStatus, event: Event): void {
    event.stopPropagation();
    this.changeStatus.emit({ appointment: this.appointment(), status });
  }
}
