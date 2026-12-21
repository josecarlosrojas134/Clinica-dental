import { Component, HostListener, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import { PatientConsent } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';

@Component({
  selector: 'app-consent-void-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './consent-void-modal.component.html',
})
export class ConsentVoidModalComponent {
  readonly consent = input.required<PatientConsent>();

  readonly closed = output<void>();
  readonly voided = output<PatientConsent>();

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly reason = signal('');
  readonly saving = signal(false);
  readonly error = signal('');

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  submit(): void {
    if (this.saving()) return;
    const reason = this.reason().trim();
    if (reason.length < 5) {
      this.error.set('Indica el motivo de la anulación (mínimo 5 caracteres).');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.api.voidPatientConsent(this.consent().id, reason).subscribe({
      next: (consent) => {
        this.saving.set(false);
        this.toast.show('Consentimiento anulado. Se conserva en el historial.');
        this.voided.emit(consent);
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }
}
