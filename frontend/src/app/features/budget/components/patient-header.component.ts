import { Component, computed, input } from '@angular/core';

import { Budget } from '../../../core/models';
import { BsPipe, DateShortPipe } from '../../../core/format.pipes';

@Component({
  selector: 'app-patient-header',
  standalone: true,
  imports: [BsPipe, DateShortPipe],
  templateUrl: './patient-header.component.html',
})
export class PatientHeaderComponent {
  readonly budget = input.required<Budget>();

  readonly validDays = computed(() => this.budget().audit.valid_days);
  readonly isApproved = computed(() =>
    ['APPROVED', 'IN_PROGRESS', 'COMPLETED'].includes(this.budget().status),
  );
}
