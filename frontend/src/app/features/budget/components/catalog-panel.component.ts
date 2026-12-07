import { NgClass } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Category, Treatment } from '../../../core/models';
import { BsPipe } from '../../../core/format.pipes';

interface CategoryChip {
  value: Category;
  label: string;
}

@Component({
  selector: 'app-catalog-panel',
  standalone: true,
  imports: [NgClass, ReactiveFormsModule, BsPipe],
  templateUrl: './catalog-panel.component.html',
})
export class CatalogPanelComponent {
  readonly treatments = input.required<Treatment[]>();
  readonly loading = input(false);
  readonly total = input(0);
  readonly searchControl = input.required<FormControl<string>>();
  readonly category = input.required<Category>();
  readonly addingId = input<number | null>(null);

  readonly categoryChange = output<Category>();
  readonly add = output<Treatment>();
  readonly manage = output<void>();

  readonly currentYear = new Date().getFullYear();
  readonly skeletons = [1, 2, 3, 4, 5];

  readonly categories: CategoryChip[] = [
    { value: 'ALL', label: 'Todos' },
    { value: 'PREVENCION', label: 'Prevención' },
    { value: 'OPERATORIA', label: 'Operatoria' },
    { value: 'ENDODONCIA', label: 'Endodoncia' },
    { value: 'PROTESIS', label: 'Prótesis' },
    { value: 'CIRUGIA', label: 'Cirugía' },
  ];
}
