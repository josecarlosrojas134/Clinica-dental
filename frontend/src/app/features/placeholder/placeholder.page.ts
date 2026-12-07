import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto w-full max-w-5xl px-6 py-8">
      <div class="mb-6 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em]">
        <span class="text-muted">{{ eyebrow() }}</span>
        <span class="text-outline">/</span>
        <span class="text-primary">{{ title() }}</span>
      </div>

      <div class="card relative overflow-hidden p-8 sm:p-12">
        <div class="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/5 blur-3xl"></div>
        <div class="relative max-w-xl">
          <div class="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <span class="material-symbols-outlined text-[30px]">{{ icon() }}</span>
          </div>
          <span class="pill mb-3 bg-amber-soft text-amber-dark">
            <span class="material-symbols-outlined text-[14px]">engineering</span>
            Módulo en preparación
          </span>
          <h1 class="font-display text-[30px] font-bold tracking-[-0.02em] text-ink">{{ title() }}</h1>
          <p class="mt-3 text-[13px] leading-6 text-muted">{{ description() }}</p>

          <div class="mt-7 flex flex-wrap gap-2.5">
            <a routerLink="/presupuestos" class="btn-primary">
              <span class="material-symbols-outlined text-[18px]">receipt_long</span>
              Ir a Presupuestos
            </a>
            <button type="button" class="btn-secondary" (click)="history.back()">
              <span class="material-symbols-outlined text-[18px]">arrow_back</span>
              Volver
            </button>
          </div>

          <div class="mt-8 grid gap-3 border-t border-surface-high pt-6 sm:grid-cols-3">
            <div class="rounded-xl bg-surface-low p-3">
              <p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Diseño</p>
              <p class="mt-1 text-[12px] font-semibold text-ink">Clinical Precision</p>
            </div>
            <div class="rounded-xl bg-surface-low p-3">
              <p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Stack</p>
              <p class="mt-1 text-[12px] font-semibold text-ink">Angular + Django + PostgreSQL</p>
            </div>
            <div class="rounded-xl bg-surface-low p-3">
              <p class="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Sede</p>
              <p class="mt-1 text-[12px] font-semibold text-ink">Cochabamba, Bolivia</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PlaceholderPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly eyebrow = signal('Gestión clínica');
  protected readonly title = signal('Módulo');
  protected readonly description = signal('');
  protected readonly icon = signal('dashboard');
  protected readonly history = window.history;

  constructor() {
    this.route.data.subscribe((data) => {
      this.eyebrow.set((data['eyebrow'] as string) ?? 'Gestión clínica');
      this.title.set((data['title'] as string) ?? 'Módulo');
      this.description.set((data['description'] as string) ?? '');
      this.icon.set((data['icon'] as string) ?? 'dashboard');
    });
  }
}
