import { Component, OnInit, computed, inject, input, signal } from '@angular/core';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import { DateTimePipe } from '../../../core/format.pipes';
import {
  Patient,
  PatientConsent,
  PatientConsentStatus,
} from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ConsentCreateModalComponent } from './consent-create-modal.component';
import { ConsentDetailModalComponent } from './consent-detail-modal.component';
import { ConsentSignModalComponent } from './consent-sign-modal.component';
import { ConsentVoidModalComponent } from './consent-void-modal.component';

type ConsentModal =
  | { type: 'create' }
  | { type: 'detail'; id: number }
  | { type: 'sign'; id: number }
  | { type: 'attach'; id: number }
  | { type: 'void'; id: number };

@Component({
  selector: 'app-patient-consents',
  standalone: true,
  imports: [
    DateTimePipe,
    ConsentCreateModalComponent,
    ConsentDetailModalComponent,
    ConsentSignModalComponent,
    ConsentVoidModalComponent,
  ],
  templateUrl: './patient-consents.component.html',
})
export class PatientConsentsComponent implements OnInit {
  readonly patient = input.required<Patient>();
  readonly canEdit = input(false);
  readonly isAdmin = input(false);

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly consents = signal<PatientConsent[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly modal = signal<ConsentModal | null>(null);

  readonly pendingCount = computed(
    () => this.consents().filter((consent) => consent.status === 'PENDING').length,
  );
  readonly signedCount = computed(
    () => this.consents().filter((consent) => consent.status === 'SIGNED').length,
  );
  readonly hasDraft = computed(() =>
    this.consents().some((consent) => consent.review_status === 'DRAFT'),
  );

  readonly selected = computed(() => {
    const state = this.modal();
    if (!state || !('id' in state)) return null;
    return this.consents().find((consent) => consent.id === state.id) ?? null;
  });

  ngOnInit(): void {
    this.loadConsents();
  }

  loadConsents(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getPatientConsents({ patient: this.patient().id }).subscribe({
      next: (page) => {
        this.consents.set(page.results);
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
    this.modal.set({ type: 'create' });
  }

  openDetail(consent: PatientConsent): void {
    this.modal.set({ type: 'detail', id: consent.id });
  }

  closeModal(): void {
    this.modal.set(null);
  }

  onCreated(consent: PatientConsent): void {
    this.consents.update((items) => [consent, ...items]);
    this.modal.set({ type: 'detail', id: consent.id });
  }

  onSigned(consent: PatientConsent): void {
    this.replaceConsent(consent);
    this.modal.set({ type: 'detail', id: consent.id });
  }

  onSignRequested(consent: PatientConsent): void {
    this.modal.set({ type: 'sign', id: consent.id });
  }

  onAttachRequested(consent: PatientConsent): void {
    this.modal.set({ type: 'attach', id: consent.id });
  }

  onVoidRequested(consent: PatientConsent): void {
    this.modal.set({ type: 'void', id: consent.id });
  }

  onVoided(consent: PatientConsent): void {
    this.replaceConsent(consent);
    this.modal.set({ type: 'detail', id: consent.id });
  }

  onDeleted(id: number): void {
    this.consents.update((items) => items.filter((consent) => consent.id !== id));
    this.modal.set(null);
  }

  statusClass(status: PatientConsentStatus): string {
    if (status === 'SIGNED') return 'bg-mint-soft text-mint-dark';
    if (status === 'VOID') return 'bg-coral-soft text-coral-dark';
    return 'bg-amber-soft text-amber-dark';
  }

  statusIcon(status: PatientConsentStatus): string {
    if (status === 'SIGNED') return 'verified';
    if (status === 'VOID') return 'block';
    return 'pending_actions';
  }

  private replaceConsent(consent: PatientConsent): void {
    this.consents.update((items) =>
      items.map((item) => (item.id === consent.id ? consent : item)),
    );
  }
}
