import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ApiService } from '../../core/api.service';
import { apiErrorMessage } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { Patient } from '../../core/models';
import { ClinicalNotesComponent } from '../budget/components/clinical-notes.component';
import { MedicalHistoryComponent } from './components/medical-history.component';
import { PatientConsentsComponent } from './components/patient-consents.component';

type RecordTab = 'history' | 'consents' | 'notes';

@Component({
  selector: 'app-patient-record-page',
  standalone: true,
  imports: [RouterLink, MedicalHistoryComponent, PatientConsentsComponent, ClinicalNotesComponent],
  templateUrl: './patient-record.page.html',
})
export class PatientRecordPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly title = inject(Title);

  readonly patient = signal<Patient | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly activeTab = signal<RecordTab>('history');

  readonly role = computed(() => this.auth.user()?.role ?? 'RECEPTION');
  readonly canEdit = computed(() => this.role() === 'ADMIN' || this.role() === 'DENTIST');
  readonly isAdmin = computed(() => this.role() === 'ADMIN');

  readonly tabs: { id: RecordTab; label: string; icon: string }[] = [
    { id: 'history', label: 'Historia clínica', icon: 'history_edu' },
    { id: 'consents', label: 'Consentimientos', icon: 'description' },
    { id: 'notes', label: 'Evolución clínica', icon: 'graphic_eq' },
  ];

  ngOnInit(): void {
    this.title.setTitle('Ficha clínica · DentiCare Pro');
    this.loadPatient();
  }

  loadPatient(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.patient.set(null);
      this.loading.set(false);
      this.loadError.set('Paciente no encontrado.');
      return;
    }

    this.loading.set(true);
    this.loadError.set('');
    this.api.getPatient(id).subscribe({
      next: (patient) => {
        this.patient.set(patient);
        this.loading.set(false);
        this.title.setTitle(`${patient.full_name} · Ficha clínica · DentiCare Pro`);
      },
      error: (error) => {
        this.patient.set(null);
        this.loading.set(false);
        this.loadError.set(apiErrorMessage(error));
      },
    });
  }

  setTab(tab: RecordTab): void {
    this.activeTab.set(tab);
  }
}
