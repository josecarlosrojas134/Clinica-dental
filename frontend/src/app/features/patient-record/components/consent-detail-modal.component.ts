import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { ApiService } from '../../../core/api.service';
import { apiErrorMessage } from '../../../core/api-error';
import { formatDateTime } from '../../../core/format';
import { DateTimePipe } from '../../../core/format.pipes';
import { PatientConsent, PatientConsentStatus } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { escapeHtml, fileExtension } from '../patient-record.utils';

@Component({
  selector: 'app-consent-detail-modal',
  standalone: true,
  imports: [DateTimePipe],
  templateUrl: './consent-detail-modal.component.html',
})
export class ConsentDetailModalComponent implements OnInit, OnDestroy {
  readonly consent = input.required<PatientConsent>();
  readonly canEdit = input(false);
  readonly isAdmin = input(false);

  readonly closed = output<void>();
  readonly signRequested = output<PatientConsent>();
  readonly attachRequested = output<PatientConsent>();
  readonly voidRequested = output<PatientConsent>();
  readonly deleted = output<number>();

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly signatureUrl = signal<string | null>(null);
  readonly documentUrl = signal<string | null>(null);
  readonly signatureLoading = signal(false);
  readonly documentLoading = signal(false);
  readonly signatureError = signal('');
  readonly documentError = signal('');
  readonly actionError = signal('');
  readonly deleting = signal(false);

  readonly canSign = computed(
    () => this.canEdit() && this.consent().status === 'PENDING',
  );
  readonly canAttach = computed(() => this.consent().status === 'PENDING');
  readonly canVoid = computed(
    () => this.canEdit() && this.consent().status !== 'VOID',
  );
  readonly canDelete = computed(
    () => this.isAdmin() && this.consent().status === 'PENDING',
  );

  ngOnInit(): void {
    this.loadSignature();
    this.loadDocument();
  }

  ngOnDestroy(): void {
    this.revokeUrl(this.signatureUrl());
    this.revokeUrl(this.documentUrl());
  }

  private toObjectUrl(blob: Blob): string | null {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    try {
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  private revokeUrl(url: string | null): void {
    if (!url || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
      return;
    }
    try {
      URL.revokeObjectURL(url);
    } catch {
      // El navegador ya liberó el recurso.
    }
  }

  loadSignature(): void {
    const consent = this.consent();
    if (!consent.has_signature_image) return;

    this.signatureLoading.set(true);
    this.signatureError.set('');
    this.api.getPatientConsentSignature(consent.id).subscribe({
      next: (blob) => {
        this.signatureLoading.set(false);
        const url = this.toObjectUrl(blob);
        if (!url) {
          this.signatureError.set('El navegador no pudo mostrar la firma.');
          return;
        }
        this.revokeUrl(this.signatureUrl());
        this.signatureUrl.set(url);
      },
      error: (error) => {
        this.signatureLoading.set(false);
        this.signatureError.set(apiErrorMessage(error));
      },
    });
  }

  loadDocument(): void {
    const consent = this.consent();
    if (!consent.has_scanned_document) return;

    this.documentLoading.set(true);
    this.documentError.set('');
    this.api.getPatientConsentDocument(consent.id).subscribe({
      next: (blob) => {
        this.documentLoading.set(false);
        const url = this.toObjectUrl(blob);
        if (!url) {
          this.documentError.set('El navegador no pudo mostrar el documento.');
          return;
        }
        this.revokeUrl(this.documentUrl());
        this.documentUrl.set(url);
      },
      error: (error) => {
        this.documentLoading.set(false);
        this.documentError.set(apiErrorMessage(error));
      },
    });
  }

  isPdf(): boolean {
    return fileExtension(this.consent().scanned_document_name) === 'pdf';
  }

  downloadDocument(): void {
    const url = this.documentUrl();
    if (!url || typeof document === 'undefined') return;
    const link = document.createElement('a');
    link.href = url;
    link.download = this.consent().scanned_document_name || 'consentimiento.pdf';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  statusClass(status: PatientConsentStatus): string {
    if (status === 'SIGNED') return 'bg-mint-soft text-mint-dark';
    if (status === 'VOID') return 'bg-coral-soft text-coral-dark';
    return 'bg-amber-soft text-amber-dark';
  }

  print(): void {
    if (typeof window === 'undefined') return;
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) {
      this.toast.show('Habilita las ventanas emergentes para imprimir.', 'error');
      return;
    }
    try {
      win.document.open();
      win.document.write(this.buildPrintHtml());
      win.document.close();
      win.focus();
      win.print();
    } catch {
      this.toast.show('No se pudo abrir la vista de impresión.', 'error');
    }
  }

  private buildPrintHtml(): string {
    const consent = this.consent();
    const body = escapeHtml(consent.body_snapshot).replace(/\n/g, '<br>');
    const rows: [string, string][] = [
      ['Paciente', consent.patient_name],
      ['Documento', consent.patient_document],
      ['Procedimiento', consent.procedure_type],
      ['Plantilla', `${consent.template_name} · ${consent.version}`],
      ['Estado', consent.status_display],
      ['Método de firma', consent.signature_method_display],
      ['Firmado por', consent.signed_by_name || 'Sin registrar'],
      ['Documento de quien firma', consent.signer_document_number || 'Sin registrar'],
      ['Fecha de firma', consent.signed_at ? formatDateTime(consent.signed_at) : 'Sin registrar'],
      ['Testigo', consent.witness_name || 'No aplica'],
      ['Documento del testigo', consent.witness_document_number || 'No aplica'],
      ['Registrado por', consent.signed_recorded_by_name || consent.created_by_name || 'Sistema'],
    ];
    const details = rows
      .map(
        ([label, value]) =>
          `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value || '—')}</td></tr>`,
      )
      .join('');
    const draft =
      consent.review_status === 'DRAFT'
        ? '<p class="draft">BORRADOR sujeto a revisión por la clínica y asesoría legal. No constituye un documento legal definitivo.</p>'
        : '';
    const voided =
      consent.status === 'VOID'
        ? `<p class="draft">ANULADO: ${escapeHtml(consent.void_reason || 'Sin motivo registrado')}</p>`
        : '';

    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(consent.title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0b1c30; margin: 32px; font-size: 12px; line-height: 1.6; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    h2 { font-size: 13px; margin: 22px 0 6px; text-transform: uppercase; letter-spacing: .06em; color: #00685f; }
    .muted { color: #565e74; font-size: 10px; }
    .draft { border: 1px solid #f59e0b; background: #fffbeb; color: #b45309; padding: 8px 10px; border-radius: 6px; font-size: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { text-align: left; border-bottom: 1px solid #dce9ff; padding: 5px 6px; vertical-align: top; }
    th { width: 34%; color: #565e74; font-weight: 600; }
    .body { border: 1px solid #bcc9c6; border-radius: 6px; padding: 12px; margin-top: 8px; }
    .signature { margin-top: 28px; display: flex; gap: 40px; }
    .line { flex: 1; border-top: 1px solid #0b1c30; padding-top: 4px; font-size: 10px; color: #565e74; }
  </style>
</head>
<body>
  <h1>${escapeHtml(consent.title)}</h1>
  <p class="muted">${escapeHtml(consent.template_name)} · versión ${escapeHtml(consent.version)}</p>
  ${draft}
  ${voided}
  <h2>Datos del consentimiento</h2>
  <table>${details}</table>
  <h2>Texto del consentimiento</h2>
  <div class="body">${body}</div>
  <div class="signature">
    <div class="line">Firma del paciente o representante</div>
    <div class="line">Firma y sello del odontólogo responsable</div>
  </div>
</body>
</html>`;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  close(): void {
    if (this.deleting()) return;
    this.closed.emit();
  }

  requestSign(): void {
    if (!this.canSign() || this.deleting()) return;
    this.signRequested.emit(this.consent());
  }

  requestAttach(): void {
    if (!this.canAttach() || this.deleting()) return;
    this.attachRequested.emit(this.consent());
  }

  requestVoid(): void {
    if (!this.canVoid() || this.deleting()) return;
    this.voidRequested.emit(this.consent());
  }

  remove(): void {
    if (!this.canDelete() || this.deleting()) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        '¿Eliminar este consentimiento pendiente? Esta acción no se puede deshacer.',
      )
    ) {
      return;
    }

    this.deleting.set(true);
    this.actionError.set('');
    this.api.deletePatientConsent(this.consent().id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toast.show('Consentimiento pendiente eliminado.');
        this.deleted.emit(this.consent().id);
      },
      error: (error) => {
        this.deleting.set(false);
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }
}
