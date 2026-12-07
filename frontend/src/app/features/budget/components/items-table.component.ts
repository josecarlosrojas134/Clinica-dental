import { NgClass } from '@angular/common';
import { Component, HostListener, input, output, signal } from '@angular/core';

import { Budget, BudgetItem, ItemStatus } from '../../../core/models';
import { BsPipe } from '../../../core/format.pipes';
import {
  ITEM_STATUS_OPTIONS,
  itemStatusClass,
  itemStatusIcon,
} from '../budget-ui';

@Component({
  selector: 'app-items-table',
  standalone: true,
  imports: [NgClass, BsPipe],
  templateUrl: './items-table.component.html',
})
export class ItemsTableComponent {
  readonly budget = input.required<Budget>();
  readonly updatingItemId = input<number | null>(null);
  readonly statusChange = output<{ item: BudgetItem; status: ItemStatus }>();

  readonly statuses = ITEM_STATUS_OPTIONS;
  readonly statusMenu = signal<number | null>(null);

  itemStatusClass = itemStatusClass;
  itemStatusIcon = itemStatusIcon;

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.statusMenu.set(null);
  }

  toggleMenu(itemId: number, event: Event): void {
    event.stopPropagation();
    this.statusMenu.update((current) => (current === itemId ? null : itemId));
  }

  selectStatus(item: BudgetItem, status: ItemStatus, event: Event): void {
    event.stopPropagation();
    this.statusMenu.set(null);
    if (item.status !== status) {
      this.statusChange.emit({ item, status });
    }
  }
}
