import { Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/api.service';
import { DateTimePipe } from '../../../core/format.pipes';
import { ClinicalNote } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';

@Component({
  selector: 'app-clinical-notes',
  standalone: true,
  imports: [FormsModule, DateTimePipe],
  templateUrl: './clinical-notes.component.html',
})
export class ClinicalNotesComponent implements OnInit, OnDestroy {
  readonly patientId = input.required<number>();
  readonly budgetId = input<number | null>(null);
  readonly canEdit = input(true);

  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly notes = signal<ClinicalNote[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly recording = signal(false);
  readonly processing = signal(false);
  readonly elapsed = signal(0);
  readonly recordingError = signal('');
  readonly lastBlob = signal<Blob | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly editText = signal('');
  readonly savingEdit = signal(false);
  readonly deletingId = signal<number | null>(null);
  readonly showManual = signal(false);
  readonly manualText = signal('');
  readonly savingManual = signal(false);

  readonly waveBars = [35, 70, 45, 90, 55, 80, 40, 65, 50, 85, 30, 75, 60, 95, 45, 70, 35, 80, 55, 65];

  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private timerId: number | null = null;
  private silenceTimer: number | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private silenceStartedAt: number | null = null;
  private startedAt = 0;
  private discard = false;
  private readonly maxSeconds = 180;
  private readonly silenceMs = 3500;

  ngOnInit(): void {
    this.loadNotes();
  }

  ngOnDestroy(): void {
    this.discard = true;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // El componente ya se está destruyendo; no hay nada que recuperar.
      }
    }
    this.cleanupRecording();
  }

  loadNotes(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api.getClinicalNotes({ patient: this.patientId() }).subscribe({
      next: (page) => {
        this.notes.set(page.results);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(this.apiErrorMessage(error));
      },
    });
  }

  async startRecording(): Promise<void> {
    if (!this.canEdit() || this.recording() || this.processing()) return;
    this.recordingError.set('');
    this.lastBlob.set(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      this.recordingError.set(
        'El navegador no permite acceder al micrófono. Usa Chrome o Edge en localhost o con HTTPS.',
      );
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      this.recordingError.set('Este navegador no soporta la grabación de audio.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.stream = stream;
      this.chunks = [];
      this.discard = false;
      this.startedAt = Date.now();
      this.elapsed.set(0);

      const mimeType = this.pickMimeType();
      this.mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) this.chunks.push(event.data);
      };
      this.mediaRecorder.onstop = () => this.finishRecording();
      this.mediaRecorder.start(250);

      this.recording.set(true);
      this.startTimer();
      this.startSilenceDetection(stream);
    } catch {
      this.cleanupRecording();
      this.recordingError.set(
        'No se pudo acceder al micrófono. Revisa los permisos del navegador e intenta nuevamente.',
      );
    }
  }

  stopRecording(): void {
    if (!this.recording()) return;
    this.recording.set(false);
    this.stopTimerAndSilence();

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else {
      this.finishRecording();
    }
  }

  cancelRecording(): void {
    if (!this.recording()) return;
    this.discard = true;
    this.recording.set(false);
    this.stopTimerAndSilence();

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else {
      this.finishRecording();
    }
  }

  retryUpload(): void {
    const blob = this.lastBlob();
    if (!blob || this.processing()) return;
    this.recordingError.set('');
    this.uploadDictation(blob);
  }

  toggleManual(): void {
    if (!this.canEdit() || this.savingManual()) return;
    this.showManual.update((value) => !value);
    if (!this.showManual()) this.manualText.set('');
  }

  saveManual(): void {
    const text = this.manualText().trim();
    if (!this.canEdit() || !text || this.savingManual()) return;

    this.savingManual.set(true);
    this.api
      .createClinicalNote({
        patient: this.patientId(),
        budget: this.budgetId() ?? null,
        text,
      })
      .subscribe({
        next: (note) => {
          this.notes.update((items) => [note, ...items]);
          this.manualText.set('');
          this.showManual.set(false);
          this.savingManual.set(false);
          this.toast.show('Nota clínica guardada.');
        },
        error: (error) => {
          this.savingManual.set(false);
          this.toast.show(this.apiErrorMessage(error), 'error');
        },
      });
  }

  startEdit(note: ClinicalNote): void {
    if (!this.canEdit()) return;
    this.editingId.set(note.id);
    this.editText.set(note.text);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editText.set('');
  }

  saveEdit(note: ClinicalNote): void {
    const text = this.editText().trim();
    if (!this.canEdit() || !text || this.savingEdit()) return;

    this.savingEdit.set(true);
    this.api.updateClinicalNote(note.id, { text }).subscribe({
      next: (updated) => {
        this.notes.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.editingId.set(null);
        this.editText.set('');
        this.savingEdit.set(false);
        this.toast.show('Nota clínica actualizada.');
      },
      error: (error) => {
        this.savingEdit.set(false);
        this.toast.show(this.apiErrorMessage(error), 'error');
      },
    });
  }

  deleteNote(note: ClinicalNote): void {
    if (!this.canEdit() || this.deletingId()) return;
    const confirmed = window.confirm(
      '¿Eliminar esta nota clínica y su audio? Esta acción no se puede deshacer.',
    );
    if (!confirmed) return;

    this.deletingId.set(note.id);
    this.api.deleteClinicalNote(note.id).subscribe({
      next: () => {
        this.notes.update((items) => items.filter((item) => item.id !== note.id));
        this.deletingId.set(null);
        this.toast.show('Nota clínica eliminada.');
      },
      error: (error) => {
        this.deletingId.set(null);
        this.toast.show(this.apiErrorMessage(error), 'error');
      },
    });
  }

  formatDuration(seconds: number | null | undefined): string {
    const total = Math.max(0, Math.floor(seconds ?? 0));
    const minutes = Math.floor(total / 60);
    const remainder = total % 60;
    return `${minutes}:${remainder.toString().padStart(2, '0')}`;
  }

  private uploadDictation(blob: Blob): void {
    this.processing.set(true);
    this.lastBlob.set(blob);

    this.api
      .dictateClinicalNote({
        patient: this.patientId(),
        budget: this.budgetId() ?? null,
        audio: blob,
        filename: `nota-voz.${this.extensionFor(blob.type)}`,
      })
      .subscribe({
        next: (note) => {
          this.notes.update((items) => [note, ...items]);
          this.processing.set(false);
          this.lastBlob.set(null);
          this.recordingError.set('');
          this.toast.show('Nota de voz guardada con su audio.');
        },
        error: (error) => {
          this.processing.set(false);
          this.recordingError.set(this.apiErrorMessage(error));
        },
      });
  }

  private finishRecording(): void {
    const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
    const blob = new Blob(this.chunks, { type: mimeType });
    this.chunks = [];
    this.stopStream();
    this.closeAudioContext();
    this.mediaRecorder = null;

    if (this.discard) {
      this.discard = false;
      return;
    }
    if (blob.size < 800) {
      this.recordingError.set('La grabación quedó vacía. Acércate al micrófono e intenta nuevamente.');
      return;
    }
    this.uploadDictation(blob);
  }

  private startTimer(): void {
    this.timerId = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - this.startedAt) / 1000);
      this.elapsed.set(seconds);
      if (seconds >= this.maxSeconds) this.stopRecording();
    }, 250);
  }

  private startSilenceDetection(stream: MediaStream): void {
    const AudioContextCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    this.audioContext = new AudioContextCtor();
    const source = this.audioContext.createMediaStreamSource(stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 512;
    source.connect(this.analyser);

    const data = new Uint8Array(this.analyser.fftSize);
    this.silenceTimer = window.setInterval(() => {
      if (!this.analyser || !this.recording()) return;
      this.analyser.getByteTimeDomainData(data);

      let sum = 0;
      for (const value of data) {
        const sample = (value - 128) / 128;
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / data.length);

      if (rms < 0.015) {
        if (this.silenceStartedAt === null) {
          this.silenceStartedAt = Date.now();
        } else if (
          Date.now() - this.silenceStartedAt >= this.silenceMs &&
          Date.now() - this.startedAt > 1500
        ) {
          this.stopRecording();
        }
      } else {
        this.silenceStartedAt = null;
      }
    }, 200);
  }

  private pickMimeType(): string {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
  }

  private extensionFor(mimeType: string): string {
    if (mimeType.includes('mp4')) return 'm4a';
    if (mimeType.includes('ogg')) return 'ogg';
    if (mimeType.includes('wav')) return 'wav';
    return 'webm';
  }

  private stopTimerAndSilence(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.silenceTimer !== null) {
      window.clearInterval(this.silenceTimer);
      this.silenceTimer = null;
    }
    this.silenceStartedAt = null;
  }

  private stopStream(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }

  private closeAudioContext(): void {
    if (this.audioContext) {
      void this.audioContext.close();
      this.audioContext = null;
    }
    this.analyser = null;
  }

  private cleanupRecording(): void {
    this.stopTimerAndSilence();
    this.stopStream();
    this.closeAudioContext();
    this.mediaRecorder = null;
  }

  private apiErrorMessage(error: unknown): string {
    const body = (error as { error?: unknown })?.error;
    if (typeof body === 'string' && body.trim()) return body;
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      if (typeof record['detail'] === 'string') return record['detail'];
      for (const key of Object.keys(record)) {
        const value = record[key];
        if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
        if (typeof value === 'string') return value;
      }
    }
    return 'No se pudo completar la operación. Verifica la conexión con el servidor.';
  }
}
