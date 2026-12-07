import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from './api.config';
import {
  AddBudgetItemPayload,
  Budget,
  BudgetList,
  Clinic,
  ClinicalNote,
  CreateClinicalNotePayload,
  DictateClinicalNotePayload,
  ItemStatus,
  Paginated,
  Patient,
  Radiograph,
  RadiographStats,
  RegisterPaymentPayload,
  Treatment,
  UpdateClinicalNotePayload,
  UploadRadiographPayload,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getClinics(): Observable<Paginated<Clinic>> {
    return this.http.get<Paginated<Clinic>>(`${API_URL}/clinics/`);
  }

  getBudgets(params: { search?: string; status?: string; patient?: number } = {}): Observable<Paginated<BudgetList>> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.patient) httpParams = httpParams.set('patient', params.patient);
    return this.http.get<Paginated<BudgetList>>(`${API_URL}/budgets/`, { params: httpParams });
  }

  getBudget(id: number): Observable<Budget> {
    return this.http.get<Budget>(`${API_URL}/budgets/${id}/`);
  }

  getTreatments(params: { search?: string; category?: string; pageSize?: number } = {}): Observable<Paginated<Treatment>> {
    let httpParams = new HttpParams().set('page_size', String(params.pageSize ?? 60));
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.category && params.category !== 'ALL') {
      httpParams = httpParams.set('category', params.category);
    }
    return this.http.get<Paginated<Treatment>>(`${API_URL}/treatments/`, { params: httpParams });
  }

  addBudgetItem(budgetId: number, payload: AddBudgetItemPayload): Observable<Budget> {
    return this.http.post<Budget>(`${API_URL}/budgets/${budgetId}/items/`, payload);
  }

  updateBudgetItemStatus(
    budgetId: number,
    itemId: number,
    status: ItemStatus,
  ): Observable<Budget> {
    return this.http.patch<Budget>(`${API_URL}/budgets/${budgetId}/items/${itemId}/`, { status });
  }

  registerPayment(budgetId: number, payload: RegisterPaymentPayload): Observable<Budget> {
    return this.http.post<Budget>(`${API_URL}/budgets/${budgetId}/payments/`, payload);
  }

  getPatients(params: { search?: string; pageSize?: number } = {}): Observable<Paginated<Patient>> {
    let httpParams = new HttpParams().set('page_size', String(params.pageSize ?? 100));
    if (params.search) httpParams = httpParams.set('search', params.search);
    return this.http.get<Paginated<Patient>>(`${API_URL}/patients/`, { params: httpParams });
  }

  getRadiographs(
    params: { search?: string; studyType?: string; patient?: number; tooth?: string } = {},
  ): Observable<Paginated<Radiograph>> {
    let httpParams = new HttpParams().set('page_size', '100');
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.studyType && params.studyType !== 'ALL') {
      httpParams = httpParams.set('study_type', params.studyType);
    }
    if (params.patient) httpParams = httpParams.set('patient', String(params.patient));
    if (params.tooth) httpParams = httpParams.set('tooth', params.tooth);
    return this.http.get<Paginated<Radiograph>>(`${API_URL}/radiographs/`, { params: httpParams });
  }

  getRadiographStats(): Observable<RadiographStats> {
    return this.http.get<RadiographStats>(`${API_URL}/radiographs/stats/`);
  }

  uploadRadiograph(payload: UploadRadiographPayload): Observable<Radiograph> {
    const form = new FormData();
    form.append('patient', String(payload.patient));
    form.append('title', payload.title);
    form.append('study_type', payload.study_type);
    form.append('tooth', payload.tooth);
    form.append('taken_at', payload.taken_at);
    form.append('notes', payload.notes);
    form.append('findings', payload.findings);
    form.append('file', payload.file, payload.file.name);
    return this.http.post<Radiograph>(`${API_URL}/radiographs/`, form);
  }

  deleteRadiograph(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/radiographs/${id}/`);
  }

  getClinicalNotes(
    params: { patient?: number; budget?: number; search?: string; page?: number } = {},
  ): Observable<Paginated<ClinicalNote>> {
    let httpParams = new HttpParams();
    if (params.patient) httpParams = httpParams.set('patient', String(params.patient));
    if (params.budget) httpParams = httpParams.set('budget', String(params.budget));
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.page) httpParams = httpParams.set('page', String(params.page));
    return this.http.get<Paginated<ClinicalNote>>(`${API_URL}/clinical-notes/`, {
      params: httpParams,
    });
  }

  createClinicalNote(payload: CreateClinicalNotePayload): Observable<ClinicalNote> {
    return this.http.post<ClinicalNote>(`${API_URL}/clinical-notes/`, payload);
  }

  dictateClinicalNote(payload: DictateClinicalNotePayload): Observable<ClinicalNote> {
    const form = new FormData();
    form.append('patient', String(payload.patient));
    if (payload.budget) form.append('budget', String(payload.budget));
    if (payload.title) form.append('title', payload.title);
    form.append('audio', payload.audio, payload.filename ?? 'nota-voz.webm');
    return this.http.post<ClinicalNote>(`${API_URL}/clinical-notes/dictate/`, form);
  }

  updateClinicalNote(id: number, payload: UpdateClinicalNotePayload): Observable<ClinicalNote> {
    return this.http.patch<ClinicalNote>(`${API_URL}/clinical-notes/${id}/`, payload);
  }

  deleteClinicalNote(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/clinical-notes/${id}/`);
  }
}
