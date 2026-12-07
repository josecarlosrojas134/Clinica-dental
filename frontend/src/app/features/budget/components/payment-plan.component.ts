import { NgClass } from '@angular/common';
import { Component, input, output } from '@angular/core';

import { Budget, Installment } from '../../../core/models';
import { BsPipe, DateShortPipe } from '../../../core/format.pipes';
import { dueLabel, parseDateOnly } from '../../../core/format';
import { installmentIcon, installmentStatusClass } from '../budget-ui';

@Component({
  selector: 'app-payment-plan',
  standalone: true,
  imports: [NgClass, BsPipe, DateShortPipe],
  templateUrl: './payment-plan.component.html',
})
export class PaymentPlanComponent {
  readonly budget = input.required<Budget>();
  readonly saving = input(false);

  readonly registerPayment = output<number | null>();
  readonly sendLink = output<void>();
  readonly invoice = output<void>();
  readonly audit = output<void>();

  installmentStatusClass = installmentStatusClass;
  installmentIcon = installmentIcon;
  dueLabel = dueLabel;

  isLast(installment: Installment): boolean {
    return installment.number === this.budget().installments.length;
  }

  dueTone(installment: Installment): string {
    if (installment.status === 'OVERDUE') return 'bg-coral-soft text-coral-dark';
    const due = parseDateOnly(installment.due_date);
    if (due && installment.status !== 'PAID') {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
      if (days <= 7) return 'bg-coral-soft text-coral-dark';
      if (days <= 15) return 'bg-amber-soft text-amber-dark';
    }
    return 'bg-surface-container text-muted';
  }

  statusLabel(installment: Installment): string {
    if (installment.status === 'PENDING' && this.isLast(installment)) return 'Por Facturar';
    return installment.status_display;
  }

  milestoneLabel(): string {
    return this.budget().summary.paid_percent >= 50 ? 'Cumplido' : 'Pendiente';
  }
}
