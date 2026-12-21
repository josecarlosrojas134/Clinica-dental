import { Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import {
  ConsentTemplate,
  Patient,
  PatientConsent,
  SignerRelationship,
} from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { renderConsentPreview } from '../patient-record.utils';

@Component({
  selector: 'app-consent-create-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './consent-create-modal.component.html',
})
export class ConsentCreateModalComponent implements OnInit {
  readonly patient = input.required<Patient>();
  readonly canEdit = input(true);

  readonly closed = output<void>();
  readonly created = output<PatientConsent>();

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly templates = signal<ConsentTemplate[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly selectedTemplateId = signal<number | null>(null);

  readonly signerRelationship = signal<SignerRelationship>('SELF');
  readonly signerDocument = signal('');
  readonly witnessName = signal('');
  readonly witnessDocument = signal('');
  readonly notes = signal('');

  readonly saving = signal(false);
  readonly formError = signal('');

  readonly signerOptions: { value: SignerRelationship; label: string }[] = [
    { value: 'SELF', label: 'Paciente' },
    { value: 'TUTOR', label: 'Padre / madre / tutor' },
    { value: 'GUARDIAN', label: 'Apoderado / representante legal' },
  ];

  readonly selectedTemplate = computed(() => {
    const id = this.selectedTemplateId();
    if (!id) return null;
    return this.templates().find((template) => template.id === id) ?? null;
  });

  readonly preview = computed(() => {
    const template = this.selectedTemplate();
    if (!template) return '';
    const patient = this.patient();
    const document = `${patient.document_type_display} ${patient.document_number}`.trim();
    return renderConsentPreview(
      template.body,
      patient.full_name,
      document,
      template.procedure_type,
    );
  });

  ngOnInit(): void {
    this.loadTemplates();
  }

  loadTemplates(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getConsentTemplates({ isActive: true }).subscribe({
      next: (page) => {
        this.templates.set(page.results);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(error));
      },
    });
  }

  selectTemplate(template: ConsentTemplate): void {
    if (this.saving()) return;
    this.selectedTemplateId.set(template.id);
    this.formError.set('');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  submit(): void {
    if (!this.canEdit() || this.saving()) return;

    const template = this.selectedTemplate();
    if (!template) {
      this.formError.set('Selecciona la plantilla de consentimiento.');
      return;
    }
    if (template.requires_witness && !this.witnessName().trim()) {
      this.formError.set('Esta plantilla requiere el nombre de un testigo.');
      return;
    }

    this.saving.set(true);
    this.formError.set('');

    this.api
      .createPatientConsent({
        patient: this.patient().id,
        template: template.id,
        signer_relationship: this.signerRelationship(),
        signer_document_number: this.signerDocument().trim(),
        witness_name: this.witnessName().trim(),
        witness_document_number: this.witnessDocument().trim(),
        notes: this.notes().trim(),
      })
      .subscribe({
        next: (consent) => {
          this.saving.set(false);
          this.toast.show('Consentimiento creado. Falta registrar la firma.');
          this.created.emit(consent);
        },
        error: (error) => {
          this.saving.set(false);
          this.formError.set(apiErrorMessage(error));
        },
      });
  }
}
