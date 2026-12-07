import { NgClass } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiService } from '../../core/api.service';
import { formatBs, formatDateTime } from '../../core/format';
import { DateTimePipe } from '../../core/format.pipes';
import {
  Budget,
  BudgetItem,
  Category,
  ItemStatus,
  RegisterPaymentPayload,
  Treatment,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AddProcedureModalComponent, NewItemFormValue } from './components/add-procedure-modal.component';
import { CatalogPanelComponent } from './components/catalog-panel.component';
import { ClinicalNotesComponent } from './components/clinical-notes.component';
import { ItemsTableComponent } from './components/items-table.component';
import { LabOrdersComponent } from './components/lab-orders.component';
import { PatientHeaderComponent } from './components/patient-header.component';
import { PaymentPlanComponent } from './components/payment-plan.component';
import { RegisterPaymentModalComponent } from './components/register-payment-modal.component';

interface TabItem {
  id: 'budgets' | 'catalog' | 'payments' | 'cash';
  label: string;
  icon: string;
  badge?: string;
}

@Component({
  selector: 'app-budget-page',
  standalone: true,
  imports: [
    NgClass,
    ReactiveFormsModule,
    DateTimePipe,
    PatientHeaderComponent,
    ItemsTableComponent,
    ClinicalNotesComponent,
    PaymentPlanComponent,
    CatalogPanelComponent,
    LabOrdersComponent,
    AddProcedureModalComponent,
    RegisterPaymentModalComponent,
  ],
  templateUrl: './budget.page.html',
})
export class BudgetPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly title = inject(Title);

  readonly budget = signal<Budget | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal('');

  readonly activeTab = signal<TabItem['id']>('budgets');
  readonly tabs: TabItem[] = [
    { id: 'budgets', label: 'Presupuestos Clínicos', icon: 'clinical_notes', badge: 'Activo' },
    { id: 'catalog', label: 'Catálogo de Aranceles', icon: 'inventory_2' },
    { id: 'payments', label: 'Control de Cuotas & Abonos', icon: 'pie_chart' },
    { id: 'cash', label: 'Caja Diaria & Cierres', icon: 'point_of_sale' },
  ];

  readonly catalog = signal<Treatment[]>([]);
  readonly catalogTotal = signal(0);
  readonly catalogLoading = signal(true);
  readonly catalogError = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly category = signal<Category>('ALL');

  readonly addTarget = signal<Treatment | null>(null);
  readonly addSaving = signal(false);
  readonly addServerError = signal('');
  readonly addingId = signal<number | null>(null);

  readonly paymentOpen = signal(false);
  readonly paymentPreselect = signal<number | null>(null);
  readonly paymentSaving = signal(false);
  readonly paymentError = signal('');

  readonly updatingItemId = signal<number | null>(null);
  readonly currentYear = new Date().getFullYear();

  readonly nextInstallment = computed(() => {
    const pending = this.budget()?.installments.filter(
      (installment) => installment.status !== 'PAID' && installment.outstanding > 0,
    );
    return pending?.[0] ?? null;
  });

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.loadCatalog());
  }

  ngOnInit(): void {
    this.title.setTitle('Presupuestos y Pagos · DentiCare Pro');
    this.loadBudget();
    this.loadCatalog();
  }

  loadBudget(): void {
    this.loading.set(true);
    this.loadError.set('');
    const routeId = Number(this.route.snapshot.paramMap.get('id'));

    if (routeId) {
      this.fetchBudget(routeId);
      return;
    }

    this.api.getBudgets().subscribe({
      next: (page) => {
        const first = page.results[0];
        if (!first) {
          this.loadError.set('Todavía no hay presupuestos registrados en la clínica.');
          this.loading.set(false);
          return;
        }
        this.fetchBudget(first.id);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(this.apiErrorMessage(error));
      },
    });
  }

  private fetchBudget(id: number): void {
    this.api.getBudget(id).subscribe({
      next: (budget) => {
        this.budget.set(budget);
        this.loading.set(false);
        this.title.setTitle(`${budget.code} · ${budget.patient.full_name} · DentiCare Pro`);
      },
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(this.apiErrorMessage(error));
      },
    });
  }

  loadCatalog(): void {
    this.catalogLoading.set(true);
    this.catalogError.set('');
    this.api
      .getTreatments({ search: this.searchControl.value, category: this.category() })
      .subscribe({
        next: (page) => {
          this.catalog.set(page.results);
          this.catalogTotal.set(page.count);
          this.catalogLoading.set(false);
        },
        error: (error) => {
          this.catalog.set([]);
          this.catalogTotal.set(0);
          this.catalogLoading.set(false);
          this.catalogError.set(this.apiErrorMessage(error));
        },
      });
  }

  setCategory(category: Category): void {
    this.category.set(category);
    this.loadCatalog();
  }

  openAdd(treatment: Treatment): void {
    this.addServerError.set('');
    this.addingId.set(treatment.id);
    window.setTimeout(() => this.addingId.set(null), 250);
    this.addTarget.set(treatment);
  }

  closeAdd(): void {
    if (this.addSaving()) return;
    this.addTarget.set(null);
    this.addServerError.set('');
  }

  saveNewItem(value: NewItemFormValue): void {
    const budget = this.budget();
    const treatment = this.addTarget();
    if (!budget || !treatment) return;

    this.addSaving.set(true);
    this.addServerError.set('');
    this.api
      .addBudgetItem(budget.id, {
        treatment: treatment.id,
        ...value,
      })
      .subscribe({
        next: (updated) => {
          this.budget.set(updated);
          this.addSaving.set(false);
          this.addTarget.set(null);
          this.toast.show(`${treatment.name} se agregó al presupuesto ${updated.code}.`);
        },
        error: (error) => {
          this.addSaving.set(false);
          this.addServerError.set(this.apiErrorMessage(error));
        },
      });
  }

  openPayment(installmentId: number | null): void {
    const budget = this.budget();
    if (!budget) return;
    if (budget.summary.balance <= 0) {
      this.toast.show('Este presupuesto ya está completamente pagado.', 'info');
      return;
    }
    this.paymentPreselect.set(installmentId);
    this.paymentError.set('');
    this.paymentOpen.set(true);
  }

  closePayment(): void {
    if (this.paymentSaving()) return;
    this.paymentOpen.set(false);
    this.paymentError.set('');
  }

  savePayment(payload: RegisterPaymentPayload): void {
    const budget = this.budget();
    if (!budget) return;
    this.paymentSaving.set(true);
    this.paymentError.set('');
    this.api.registerPayment(budget.id, payload).subscribe({
      next: (updated) => {
        this.budget.set(updated);
        this.paymentSaving.set(false);
        this.paymentOpen.set(false);
        this.toast.show(`Abono de ${formatBs(payload.amount)} registrado correctamente.`);
      },
      error: (error) => {
        this.paymentSaving.set(false);
        this.paymentError.set(this.apiErrorMessage(error));
      },
    });
  }

  changeItemStatus(event: { item: BudgetItem; status: ItemStatus }): void {
    const budget = this.budget();
    if (!budget) return;
    this.updatingItemId.set(event.item.id);
    this.api.updateBudgetItemStatus(budget.id, event.item.id, event.status).subscribe({
      next: (updated) => {
        this.budget.set(updated);
        this.updatingItemId.set(null);
        this.toast.show(`Estado de "${event.item.name}" actualizado.`);
      },
      error: (error) => {
        this.updatingItemId.set(null);
        this.toast.show(this.apiErrorMessage(error), 'error');
      },
    });
  }

  tabClick(id: TabItem['id']): void {
    if (id === 'budgets') {
      this.activeTab.set(id);
      return;
    }
    if (id === 'catalog') {
      this.scrollTo('catalog-panel');
      this.toast.show('El catálogo rápido está disponible en el panel derecho.', 'info');
      return;
    }
    if (id === 'payments') {
      this.scrollTo('payment-plan');
      return;
    }
    this.toast.show('Caja diaria y cierres se habilitarán en la siguiente fase.', 'info');
  }

  focusCatalog(): void {
    this.scrollTo('catalog-panel');
    window.setTimeout(() => document.getElementById('catalog-search')?.focus(), 350);
  }

  printBudget(): void {
    window.print();
  }

  newBudget(): void {
    this.toast.show('La creación de un presupuesto nuevo estará disponible en la siguiente fase.', 'info');
  }

  sendPaymentLink(): void {
    const budget = this.budget();
    if (!budget) return;
    const phone = budget.patient.phone.replace(/\D/g, '');
    const message = `Hola ${budget.patient.first_name}, te compartimos el estado de tu presupuesto ${budget.code} de Clínica Dental San Lucas. Saldo pendiente: ${formatBs(budget.summary.balance)}. Puedes pagar por QR o transferencia bancaria. Cualquier consulta estamos a la orden.`;
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
      this.toast.show('Se abrió WhatsApp con el recordatorio de pago.', 'info');
    } else {
      this.toast.show('El paciente no tiene un teléfono registrado.', 'error');
    }
  }

  emitInvoice(): void {
    this.toast.show('Facturación electrónica (SIAT Bolivia) se integrará en la siguiente fase.', 'info');
  }

  showAudit(): void {
    const budget = this.budget();
    if (!budget) return;
    this.toast.show(
      `Creado el ${formatDateTime(budget.audit.created_at)} · Última modificación ${formatDateTime(budget.audit.updated_at)}.`,
      'info',
    );
  }

  viewChart(): void {
    this.toast.show('El odontograma interactivo se habilitará en el módulo Pacientes.', 'info');
  }

  view3d(): void {
    this.toast.show('La vista 3D de cuadrantes estará disponible en la siguiente fase.', 'info');
  }

  manageCatalog(): void {
    this.toast.show('La administración de aranceles se habilitará en Configuración.', 'info');
  }

  private scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
