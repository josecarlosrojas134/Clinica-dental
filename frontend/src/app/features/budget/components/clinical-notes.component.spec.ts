import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiService } from '../../../core/api.service';
import { ClinicalNote, Paginated } from '../../../core/models';
import { ToastService } from '../../../core/toast.service';
import { ClinicalNotesComponent } from './clinical-notes.component';

const baseNote: ClinicalNote = {
  id: 1,
  patient: 1,
  patient_name: 'Valentina Silva Morán',
  patient_document: '8541236-CB',
  budget: 10,
  budget_code: 'PR-2026-0492',
  author: 1,
  author_name: 'Dra. Sofía Jenkins',
  title: 'Evolución · Endodoncia pieza 16',
  text: 'Paciente toleró bien la sesión. Control en 7 días.',
  source: 'MANUAL',
  source_display: 'Nota manual',
  audio_url: null,
  audio_name: '',
  audio_size: 0,
  audio_size_display: '0 B',
  audio_duration: null,
  is_demo: true,
  created_at: '2026-12-05T14:02:04-04:00',
  updated_at: '2026-12-05T14:02:04-04:00',
};

function page(results: ClinicalNote[]): Paginated<ClinicalNote> {
  return { count: results.length, next: null, previous: null, results };
}

describe('ClinicalNotesComponent', () => {
  let fixture: ComponentFixture<ClinicalNotesComponent>;
  let component: ClinicalNotesComponent;
  let api: {
    getClinicalNotes: ReturnType<typeof vi.fn>;
    createClinicalNote: ReturnType<typeof vi.fn>;
    updateClinicalNote: ReturnType<typeof vi.fn>;
    deleteClinicalNote: ReturnType<typeof vi.fn>;
  };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = {
      getClinicalNotes: vi.fn(() => of(page([baseNote]))),
      createClinicalNote: vi.fn(() =>
        of({ ...baseNote, id: 2, title: 'Nota clínica · 05/12/2026 14:18', text: 'Nueva nota' }),
      ),
      updateClinicalNote: vi.fn(() => of({ ...baseNote, text: 'Texto corregido' })),
      deleteClinicalNote: vi.fn(() => of(void 0)),
    };
    toast = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ClinicalNotesComponent],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClinicalNotesComponent);
    fixture.componentRef.setInput('patientId', 1);
    fixture.componentRef.setInput('budgetId', 10);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads the patient notes on init and renders them', () => {
    expect(api.getClinicalNotes).toHaveBeenCalledWith({ patient: 1 });
    expect(component.loading()).toBe(false);
    expect(component.notes().length).toBe(1);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Evolución · Endodoncia pieza 16');
    expect(text).toContain('Paciente toleró bien la sesión.');
  });

  it('shows the empty state when the patient has no notes', () => {
    component.notes.set([]);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aún no hay notas clínicas');
  });

  it('saves a manual note and prepends it to the list', () => {
    component.toggleManual();
    component.manualText.set('  Nueva nota  ');
    component.saveManual();
    fixture.detectChanges();

    expect(api.createClinicalNote).toHaveBeenCalledWith({
      patient: 1,
      budget: 10,
      text: 'Nueva nota',
    });
    expect(component.notes().length).toBe(2);
    expect(component.notes()[0].id).toBe(2);
    expect(component.showManual()).toBe(false);
    expect(component.manualText()).toBe('');
    expect(toast.show).toHaveBeenCalledWith('Nota clínica guardada.');
  });

  it('does not create a manual note when the text is empty', () => {
    component.manualText.set('   ');
    component.saveManual();

    expect(api.createClinicalNote).not.toHaveBeenCalled();
  });

  it('updates an edited note in place', () => {
    component.startEdit(baseNote);
    component.editText.set('  Texto corregido  ');
    component.saveEdit(baseNote);
    fixture.detectChanges();

    expect(api.updateClinicalNote).toHaveBeenCalledWith(1, { text: 'Texto corregido' });
    expect(component.notes()[0].text).toBe('Texto corregido');
    expect(component.editingId()).toBeNull();
    expect(toast.show).toHaveBeenCalledWith('Nota clínica actualizada.');
  });

  it('deletes a note after confirmation', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    component.deleteNote(baseNote);
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalled();
    expect(api.deleteClinicalNote).toHaveBeenCalledWith(1);
    expect(component.notes().length).toBe(0);
    expect(toast.show).toHaveBeenCalledWith('Nota clínica eliminada.');
    confirmSpy.mockRestore();
  });

  it('keeps the note when deletion is cancelled', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.deleteNote(baseNote);

    expect(api.deleteClinicalNote).not.toHaveBeenCalled();
    expect(component.notes().length).toBe(1);
    confirmSpy.mockRestore();
  });

  it('exposes the API error when notes cannot be loaded', () => {
    api.getClinicalNotes.mockReturnValue(
      throwError(() => ({ error: { detail: 'Sin conexión con el servidor.' } })),
    );

    component.loadNotes();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(component.loadError()).toBe('Sin conexión con el servidor.');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sin conexión con el servidor.');
  });

  it('formats durations as minutes and seconds', () => {
    expect(component.formatDuration(0)).toBe('0:00');
    expect(component.formatDuration(9)).toBe('0:09');
    expect(component.formatDuration(125)).toBe('2:05');
    expect(component.formatDuration(null)).toBe('0:00');
  });

  it('hides writing controls and blocks mutations in read-only mode', () => {
    fixture.componentRef.setInput('canEdit', false);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';
    expect(text).toContain('Solo lectura');

    const buttonText = Array.from(element.querySelectorAll('button'))
      .map((button) => (button.textContent ?? '').replace(/\s+/g, ' ').trim())
      .join(' | ');
    expect(buttonText).not.toContain('Nota manual');
    expect(buttonText).not.toContain('Dictar nota');
    expect(element.querySelector('button[title="Editar nota"]')).toBeNull();
    expect(element.querySelector('button[title="Eliminar nota"]')).toBeNull();

    component.toggleManual();
    component.manualText.set('Intento de nota');
    component.saveManual();
    component.startEdit(baseNote);
    component.editText.set('Intento de cambio');
    component.saveEdit(baseNote);
    component.deleteNote(baseNote);

    expect(component.showManual()).toBe(false);
    expect(component.editingId()).toBeNull();
    expect(api.createClinicalNote).not.toHaveBeenCalled();
    expect(api.updateClinicalNote).not.toHaveBeenCalled();
    expect(api.deleteClinicalNote).not.toHaveBeenCalled();
  });
});
