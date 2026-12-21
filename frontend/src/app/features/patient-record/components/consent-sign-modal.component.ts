import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import { PatientConsent, SignerRelationship } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import {
  formatFileSize,
  validateScanFile,
} from '../patient-record.utils';
import { SignaturePadComponent } from './signature-pad.component';

type SignatureMode = 'sign' | 'attach';
type CaptureMethod = 'pad' | 'scan';

@Component({
  selector: 'app-consent-sign-modal',
  standalone: true,
  imports: [FormsModule, SignaturePadComponent],
  templateUrl: './consent-sign-modal.component.html',
})
export class ConsentSignModalComponent implements OnInit {
  readonly consent = input.required<PatientConsent>();
  readonly mode = input<SignatureMode>('sign');

  readonly closed = output<void>();
  readonly signed = output<PatientConsent>();

  @ViewChild(SignaturePadComponent) private pad?: SignaturePadComponent;
  @ViewChild('scanInput') private scanInput?: ElementRef<HTMLInputElement>;

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly method = signal<CaptureMethod>('pad');
  readonly signedByName = signal('');
  readonly signerRelationship = signal<SignerRelationship>('SELF');
  readonly signerDocument = signal('');
  readonly witnessName = signal('');
  readonly witnessDocument = signal('');
  readonly notes = signal('');
  readonly scanFile = signal<File | null>(null);
  readonly scanError = signal('');
  readonly formError = signal('');
  readonly saving = signal(false);

  readonly signerOptions: { value: SignerRelationship; label: string }[] = [
    { value: 'SELF', label: 'Paciente' },
    { value: 'TUTOR', label: 'Padre / madre / tutor' },
    { value: 'GUARDIAN', label: 'Apoderado / representante legal' },
  ];

  ngOnInit(): void {
    const consent = this.consent();
    this.signedByName.set(consent.signed_by_name || consent.patient_name);
    this.signerRelationship.set(consent.signer_relationship);
    this.signerDocument.set(consent.signer_document_number);
    this.witnessName.set(consent.witness_name);
    this.witnessDocument.set(consent.witness_document_number);
    this.notes.set(consent.notes);
    this.method.set(this.mode() === 'attach' ? 'scan' : 'pad');
  }

  get isAttach(): boolean {
    return this.mode() === 'attach';
  }

  setMethod(method: CaptureMethod): void {
    if (this.saving()) return;
    this.method.set(method);
    this.formError.set('');
    this.scanError.set('');
  }

  onScanSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (!file) {
      this.scanFile.set(null);
      this.scanError.set('');
      return;
    }
    const error = validateScanFile(file);
    if (error) {
      this.scanFile.set(null);
      this.scanError.set(error);
      input.value = '';
      return;
    }
    this.scanFile.set(file);
    this.scanError.set('');
  }

  clearScan(): void {
    this.scanFile.set(null);
    this.scanError.set('');
    if (this.scanInput) this.scanInput.nativeElement.value = '';
  }

  formatSize(bytes: number): string {
    return formatFileSize(bytes);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  async submit(): Promise<void> {
    if (this.saving()) return;

    const consent = this.consent();
    const name = this.signedByName().trim();
    if (!name) {
      this.formError.set('Escribe el nombre completo de quien firma.');
      return;
    }
    if (consent.requires_witness && !this.witnessName().trim()) {
      this.formError.set('Esta plantilla requiere el nombre de un testigo.');
      return;
    }

    const method = this.method();
    let signature: File | null = null;
    let scan: File | null = null;

    if (!this.isAttach && method === 'pad') {
      if (typeof File === 'undefined') {
        this.formError.set('El navegador no permite adjuntar la firma.');
        return;
      }
      this.saving.set(true);
      this.formError.set('');
      const blob = (await this.pad?.exportBlob()) ?? null;
      if (!blob) {
        this.saving.set(false);
        this.formError.set('Dibuja la firma en el recuadro antes de continuar.');
        return;
      }
      signature = new File([blob], 'firma-paciente.png', { type: 'image/png' });
    } else {
      const selected = this.scanFile();
      const error = validateScanFile(selected);
      if (error || !selected) {
        this.formError.set(error ?? 'Selecciona el documento escaneado.');
        return;
      }
      scan = selected;
    }

    this.saving.set(true);
    this.formError.set('');

    const payload = {
      signed_by_name: name,
      signer_relationship: this.signerRelationship(),
      signer_document_number: this.signerDocument().trim(),
      witness_name: this.witnessName().trim(),
      witness_document_number: this.witnessDocument().trim(),
      notes: this.notes().trim(),
    };

    const request = this.isAttach
      ? this.api.attachConsentDocument(consent.id, {
          ...payload,
          scanned_document: scan as File,
        })
      : this.api.signPatientConsent(consent.id, {
          ...payload,
          signature_image: signature,
          scanned_document: scan,
        });

    request.subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.toast.show(
          this.isAttach
            ? 'Escaneo adjuntado. El consentimiento quedó firmado.'
            : 'Consentimiento firmado correctamente.',
        );
        this.signed.emit(updated);
      },
      error: (error) => {
        this.saving.set(false);
        this.formError.set(apiErrorMessage(error));
      },
    });
  }
}
