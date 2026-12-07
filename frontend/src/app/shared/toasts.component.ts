import { Component, inject } from '@angular/core';

import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toasts',
  standalone: true,
  template: `
    <div class="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(92vw,380px)] flex-col gap-2">
      @for (toast of toastService.toasts(); track toast.id) {
        <button
          type="button"
          class="pointer-events-auto flex animate-fade-up items-start gap-3 rounded-xl border bg-surface-lowest p-3.5 text-left shadow-modal"
          [class.border-mint/40]="toast.kind === 'success'"
          [class.border-coral/40]="toast.kind === 'error'"
          [class.border-primary/30]="toast.kind === 'info'"
          (click)="toastService.dismiss(toast.id)"
        >
          <span
            class="material-symbols-outlined mt-0.5 text-[20px]"
            [class.text-mint-dark]="toast.kind === 'success'"
            [class.text-coral-dark]="toast.kind === 'error'"
            [class.text-primary]="toast.kind === 'info'"
          >
            {{ toast.kind === 'success' ? 'check_circle' : toast.kind === 'error' ? 'error' : 'info' }}
          </span>
          <span class="text-[13px] font-medium leading-5 text-ink">{{ toast.message }}</span>
          <span class="material-symbols-outlined ml-auto text-[16px] text-outline">close</span>
        </button>
      }
    </div>
  `,
})
export class ToastsComponent {
  protected readonly toastService = inject(ToastService);
}
