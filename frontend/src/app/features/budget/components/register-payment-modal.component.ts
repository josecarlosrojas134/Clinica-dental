import { NgClass } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { BsPipe, DateShortPipe } from '../../../core/format.pipes';
import { Budget, Installment, RegisterPaymentPayload } from '../../../core/models';
import { todayIso } from '../../../core/format';

interface PaymentMethod {
  value: string;
  label: string;
  icon: string;
}
@Component({
  selector: 'app-register-payment-modal',
  standalone: true,
  imports: [NgClass, ReactiveFormsModule, BsPipe, DateShortPipe],
  templateUrl: './register-payment-modal.component.html',
})
export class RegisterPaymentModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly budget = input.required<Budget>();
  readonly preselectedId = input<number | null>(null);
  readonly saving = input(false);
  readonly serverError = input('');

  readonly close = output<void>();
  readonly save = output<RegisterPaymentPayload>();

  readonly methods: PaymentMethod[] = [
    { value: 'CASH', label: 'Efectivo', icon: 'payments' },
    { value: 'DEBIT', label: 'Débito', icon: 'credit_card' },
    { value: 'TRANSFER', label: 'Transferencia', icon: 'account_balance' },
    { value: 'QR', label: 'Pago QR', icon: 'qr_code_2' },
    { value: 'CREDIT', label: 'Crédito', icon: 'credit_score' },
  ];

  readonly error = signal('');
  readonly selectedId = signal(0);
  readonly amountValue = signal(0);
  readonly methodValue = signal('CASH');

  readonly form = this.fb.nonNullable.group({
    installment: [0, Validators.required],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    method: ['CASH', Validators.required],
    reference: [''],
    paid_at: [todayIso(), Validators.required],
    notes: [''],
  });

  readonly pendingInstallments = computed(() =>
    this.budget().installments.filter(
      (installment) => installment.status !== 'PAID' && installment.outstanding > 0,
    ),
  );

  readonly selected = computed<Installment | null>(
    () =>
      this.pendingInstallments().find((installment) => installment.id === this.selectedId()) ?? null,
  );

  readonly exceedsBalance = computed(() => {
    const installment = this.selected();
    return !!installment && this.amountValue() > installment.outstanding + 0.001;
  });

  readonly afterPayment = computed(() => {
    const installment = this.selected();
    if (!installment) return 0;
    return Math.max(0, Math.round((installment.outstanding - this.amountValue()) * 100) / 100);
  });

  constructor() {
    this.form.controls.installment.valueChanges.subscribe((id) => {
      this.selectedId.set(Number(id) || 0);
      const installment = this.pendingInstallments().find((item) => item.id === Number(id));
      if (installment) {
        this.form.controls.amount.setValue(installment.outstanding, { emitEvent: false });
        this.amountValue.set(installment.outstanding);
      }
      this.error.set('');
    });

    this.form.controls.amount.valueChanges.subscribe((amount) => {
      this.amountValue.set(Number(amount) || 0);
      this.error.set('');
    });
  }

  ngOnInit(): void {
    const pending = this.pendingInstallments();
    const target =
      pending.find((installment) => installment.id === this.preselectedId()) ?? pending[0];
    if (target) {
      this.form.patchValue({
        installment: target.id,
        amount: target.outstanding,
      });
      this.selectedId.set(target.id);
      this.amountValue.set(target.outstanding);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) {
      this.close.emit();
    }
  }

  setMethod(method: string): void {
    this.form.controls.method.setValue(method);
    this.methodValue.set(method);
  }

  submit(): void {
    this.error.set('');
    const installment = this.selected();
    if (!installment) {
      this.error.set('Selecciona una cuota pendiente.');
      return;
    }
    const amount = Number(this.form.controls.amount.value);
    if (!amount || amount <= 0) {
      this.error.set('Ingresa un monto mayor a cero.');
      return;
    }
    if (amount > installment.outstanding + 0.001) {
      this.error.set(`El monto no puede superar el saldo de la cuota (${this.formatMoney(installment.outstanding)}).`);
      return;
    }

    const value = this.form.getRawValue();
    this.save.emit({
      installment: installment.id,
      amount: Math.round(amount * 100) / 100,
      method: value.method,
      reference: value.reference.trim(),
      paid_at: value.paid_at,
      notes: value.notes.trim(),
    });
  }

  formatMoney(value: number): string {
    return new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 }).format(value);
  }
}
