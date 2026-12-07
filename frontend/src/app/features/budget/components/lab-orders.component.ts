import { Component, input, output } from '@angular/core';

import { Budget, LabOrder } from '../../../core/models';
import { BsPipe, DateShortPipe } from '../../../core/format.pipes';

@Component({
  selector: 'app-lab-orders',
  standalone: true,
  imports: [BsPipe, DateShortPipe],
  templateUrl: './lab-orders.component.html',
})
export class LabOrdersComponent {
  readonly budget = input.required<Budget>();
  readonly viewChart = output<void>();
  readonly view3d = output<void>();

  statusClass(status: LabOrder['status']): string {
    switch (status) {
      case 'IN_PROGRESS':
        return 'bg-amber-soft text-amber-dark';
      case 'SENT':
        return 'bg-surface-container text-primary';
      case 'RECEIVED':
      case 'DELIVERED':
        return 'bg-mint-soft text-mint-dark';
      case 'CANCELLED':
        return 'bg-coral-soft text-coral-dark';
      default:
        return 'bg-surface-high text-muted';
    }
  }
}
