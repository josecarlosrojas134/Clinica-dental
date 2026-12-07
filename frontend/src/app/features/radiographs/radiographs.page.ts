import { NgClass } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl, Title } from '@angular/platform-browser';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import { ApiService } from '../../core/api.service';
import { todayIso } from '../../core/format';
import { DateShortPipe } from '../../core/format.pipes';
import {
  Patient,
  Radiograph,
  RadiographStats,
  RadiographStudyType,
  UploadRadiographPayload,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';

type StudyFilterId = 'ALL' | RadiographStudyType;

interface StudyFilter {
  id: StudyFilterId;
  label: string;
  icon: string;
}

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
const TOOTH_NAMES = [
  'Incisivo central',
  'Incisivo lateral',
  'Canino',
  'Primer premolar',
  'Segundo premolar',
  'Primer molar',
  'Segundo molar',
  'Tercer molar',
];
const QUADRANTS = [
  { digit: '1', label: 'Sup. derecho' },
  { digit: '2', label: 'Sup. izquierdo' },
  { digit: '3', label: 'Inf. izquierdo' },
  { digit: '4', label: 'Inf. derecho' },
];

@Component({
  selector: 'app-radiographs-page',
  standalone: true,
  imports: [NgClass, ReactiveFormsModule, DateShortPipe],
  templateUrl: './radiographs.page.html',
})
export class RadiographsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);
  private readonly fb = inject(FormBuilder);
  private readonly sanitizer = inject(DomSanitizer);

  readonly radiographs = signal<Radiograph[]>([]);
  readonly stats = signal<RadiographStats | null>(null);
  readonly patients = signal<Patient[]>([]);

  readonly loading = signal(true);
  readonly loadError = signal('');

  readonly searchControl = this.fb.nonNullable.control('');
  readonly typeFilter = signal<StudyFilterId>('ALL');
  readonly patientFilter = signal<number | null>(null);

  readonly filters: StudyFilter[] = [
    { id: 'ALL', label: 'Todos', icon: 'grid_view' },
    { id: 'PANORAMIC', label: 'Panorámicas', icon: 'panorama' },
    { id: 'PERIAPICAL', label: 'Periapicales', icon: 'dentistry' },
    { id: 'BITEWING', label: 'Bitewing', icon: 'view_agenda' },
    { id: 'OCCLUSAL', label: 'Oclusales', icon: 'crop_landscape' },
    { id: 'CBCT', label: 'CBCT / 3D', icon: '3d_rotation' },
    { id: 'OTHER', label: 'Otros', icon: 'description' },
  ];

  readonly toothOptions = [
    { value: 'GEN', label: 'General / toda la boca' },
    ...QUADRANTS.flatMap((quadrant) =>
      TOOTH_NAMES.map((name, index) => ({
        value: `${quadrant.digit}${index + 1}`,
        label: `${quadrant.digit}${index + 1} · ${name} (${quadrant.label})`,
      })),
    ),
  ];

  readonly uploadForm = this.fb.nonNullable.group({
    patient: [0, [Validators.required, Validators.min(1)]],
    title: ['', [Validators.required, Validators.maxLength(180)]],
    study_type: ['PERIAPICAL' as RadiographStudyType, [Validators.required]],
    tooth: ['GEN'],
    taken_at: [todayIso()],
    notes: [''],
    findings: [''],
  });

  readonly file = signal<File | null>(null);
  readonly filePreview = signal<string | null>(null);
  readonly dragActive = signal(false);
  readonly uploadOpen = signal(false);
  readonly uploadSaving = signal(false);
  readonly uploadError = signal('');
  readonly submitted = signal(false);

  readonly viewer = signal<Radiograph | null>(null);
  readonly zoom = signal(1);
  readonly rotation = signal(0);
  readonly deleting = signal(false);
  readonly deleteConfirm = signal(false);

  readonly zoomLabel = computed(() => `${Math.round(this.zoom() * 100)}%`);
  readonly totalCount = computed(() => this.stats()?.total ?? this.radiographs().length);
  readonly patientCount = computed(() => this.stats()?.patients ?? 0);
  readonly typeCount = computed(() => Object.keys(this.stats()?.by_type ?? {}).length);
  readonly latest = computed<Radiograph | null>(
    () => this.stats()?.latest ?? this.radiographs()[0] ?? null,
  );
  readonly hasFilters = computed(
    () =>
      this.searchControl.value.trim().length > 0 ||
      this.typeFilter() !== 'ALL' ||
      this.patientFilter() !== null,
  );
  readonly pdfUrl = computed<SafeResourceUrl | null>(() => {
    const study = this.viewer();
    if (!study || study.is_image || !study.file_url) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(study.file_url);
  });

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.loadRadiographs());
  }

  ngOnInit(): void {
    this.title.setTitle('Radiografías & Archivos · DentiCare Pro');
    this.loadPatients();
    this.loadAll();
  }

  loadAll(): void {
    this.loadRadiographs();
    this.loadStats();
  }

  loadRadiographs(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.api
      .getRadiographs({
        search: this.searchControl.value.trim() || undefined,
        studyType: this.typeFilter(),
        patient: this.patientFilter() ?? undefined,
      })
      .subscribe({
        next: (page) => {
          this.radiographs.set(page.results);
          this.loading.set(false);
        },
        error: (error) => {
          this.radiographs.set([]);
          this.loading.set(false);
          this.loadError.set(this.apiErrorMessage(error));
        },
      });
  }

  loadStats(): void {
    this.api.getRadiographStats().subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => this.stats.set(null),
    });
  }

  loadPatients(): void {
    this.api.getPatients({ pageSize: 100 }).subscribe({
      next: (page) => this.patients.set(page.results),
      error: () => this.patients.set([]),
    });
  }

  setType(type: StudyFilterId): void {
    if (this.typeFilter() === type) return;
    this.typeFilter.set(type);
    this.loadRadiographs();
  }

  setPatientFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.patientFilter.set(value ? Number(value) : null);
    this.loadRadiographs();
  }

  clearFilters(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.typeFilter.set('ALL');
    this.patientFilter.set(null);
    this.loadRadiographs();
  }

  countFor(type: StudyFilterId): number {
    if (type === 'ALL') return this.stats()?.total ?? this.radiographs().length;
    return this.stats()?.by_type[type] ?? 0;
  }

  studyTone(type: RadiographStudyType): string {
    switch (type) {
      case 'PANORAMIC':
        return 'bg-sky/10 text-sky';
      case 'PERIAPICAL':
        return 'bg-primary/10 text-primary';
      case 'BITEWING':
        return 'bg-violet/10 text-violet';
      case 'OCCLUSAL':
        return 'bg-amber-soft text-amber-dark';
      case 'CBCT':
        return 'bg-mint-soft text-mint-dark';
      default:
        return 'bg-surface-container text-muted';
    }
  }

  studyIcon(type: RadiographStudyType): string {
    return this.filters.find((filter) => filter.id === type)?.icon ?? 'description';
  }

  openViewer(study: Radiograph): void {
    this.viewer.set(study);
    this.zoom.set(1);
    this.rotation.set(0);
    this.deleteConfirm.set(false);
    this.lockScroll();
  }

  closeViewer(): void {
    if (this.deleting()) return;
    this.viewer.set(null);
    this.deleteConfirm.set(false);
    if (!this.uploadOpen()) this.unlockScroll();
  }

  zoomIn(): void {
    this.zoom.update((value) => Math.min(4, Math.round((value + 0.25) * 100) / 100));
  }

  zoomOut(): void {
    this.zoom.update((value) => Math.max(0.5, Math.round((value - 0.25) * 100) / 100));
  }

  resetView(): void {
    this.zoom.set(1);
    this.rotation.set(0);
  }

  rotate(): void {
    this.rotation.update((value) => (value + 90) % 360);
  }

  step(delta: number): void {
    const list = this.radiographs();
    const current = this.viewer();
    if (!list.length || !current) return;
    const index = list.findIndex((item) => item.id === current.id);
    if (index === -1) return;
    const next = list[(index + delta + list.length) % list.length];
    this.openViewer(next);
  }

  download(): void {
    const study = this.viewer();
    if (!study?.file_url) return;
    const link = document.createElement('a');
    link.href = study.file_url;
    link.download = study.file_name || 'radiografia';
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  askDelete(): void {
    this.deleteConfirm.set(true);
  }

  cancelDelete(): void {
    this.deleteConfirm.set(false);
  }

  confirmDelete(): void {
    const study = this.viewer();
    if (!study) return;
    this.deleting.set(true);
    this.api.deleteRadiograph(study.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.viewer.set(null);
        this.deleteConfirm.set(false);
        this.unlockScroll();
        this.toast.show(`Estudio "${study.title}" eliminado.`);
        this.loadAll();
      },
      error: (error) => {
        this.deleting.set(false);
        this.toast.show(this.apiErrorMessage(error), 'error');
      },
    });
  }

  openUpload(patientId: number | null = null): void {
    this.submitted.set(false);
    this.uploadError.set('');
    this.clearFile();
    const patient =
      patientId ?? this.patientFilter() ?? this.patients()[0]?.id ?? 0;
    this.uploadForm.reset({
      patient,
      title: '',
      study_type: 'PERIAPICAL',
      tooth: 'GEN',
      taken_at: todayIso(),
      notes: '',
      findings: '',
    });
    this.uploadOpen.set(true);
    this.lockScroll();
  }

  closeUpload(): void {
    if (this.uploadSaving()) return;
    this.uploadOpen.set(false);
    this.clearFile();
    if (!this.viewer()) this.unlockScroll();
  }

  onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.acceptFile(file);
    input.value = '';
  }

  acceptFile(file: File): void {
    this.uploadError.set('');
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      this.toast.show('Formato no permitido. Usa JPG, PNG, WEBP o PDF.', 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.toast.show('El archivo supera el límite de 20 MB.', 'error');
      return;
    }
    this.clearFile();
    this.file.set(file);
    if (file.type.startsWith('image/')) {
      this.filePreview.set(URL.createObjectURL(file));
    }
    if (!this.uploadForm.controls.title.value) {
      this.uploadForm.controls.title.setValue(
        file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(),
      );
    }
  }

  clearFile(): void {
    const preview = this.filePreview();
    if (preview) URL.revokeObjectURL(preview);
    this.filePreview.set(null);
    this.file.set(null);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragActive.set(false);
    const dropped = event.dataTransfer?.files?.[0];
    if (dropped) this.acceptFile(dropped);
  }

  submitUpload(): void {
    this.submitted.set(true);
    const file = this.file();
    if (this.uploadForm.invalid) {
      this.uploadError.set('Completa el paciente y el título del estudio.');
      return;
    }
    if (!file) {
      this.uploadError.set('Adjunta una imagen JPG/PNG/WEBP o un documento PDF.');
      return;
    }
    const value = this.uploadForm.getRawValue();
    const payload: UploadRadiographPayload = {
      patient: value.patient,
      title: value.title.trim(),
      study_type: value.study_type,
      tooth: value.tooth,
      taken_at: value.taken_at,
      notes: value.notes.trim(),
      findings: value.findings.trim(),
      file,
    };
    this.uploadSaving.set(true);
    this.uploadError.set('');
    this.api.uploadRadiograph(payload).subscribe({
      next: (created) => {
        this.uploadSaving.set(false);
        this.uploadOpen.set(false);
        this.clearFile();
        this.toast.show(`Estudio "${created.title}" cargado correctamente.`);
        this.loadAll();
        this.openViewer(created);
      },
      error: (error) => {
        this.uploadSaving.set(false);
        this.uploadError.set(this.apiErrorMessage(error));
      },
    });
  }

  @HostListener('window:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent): void {
    if (this.uploadOpen()) {
      if (event.key === 'Escape') this.closeUpload();
      return;
    }
    if (!this.viewer()) return;
    switch (event.key) {
      case 'Escape':
        this.closeViewer();
        break;
      case '+':
      case '=':
        this.zoomIn();
        break;
      case '-':
        this.zoomOut();
        break;
      case '0':
        this.resetView();
        break;
      case 'ArrowRight':
        this.step(1);
        break;
      case 'ArrowLeft':
        this.step(-1);
        break;
    }
  }

  private lockScroll(): void {
    document.body.style.overflow = 'hidden';
  }

  private unlockScroll(): void {
    document.body.style.overflow = '';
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
