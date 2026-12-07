import { Component, HostListener, OnInit, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { BsPipe } from '../../../core/format.pipes';
import { ItemStatus, Treatment } from '../../../core/models';
import { ITEM_STATUS_OPTIONS } from '../budget-ui';

export interface NewItemFormValue {
  tooth: string;
  quantity: number;
  discount_percent: number;
  technique: string;
  status: ItemStatus;
  notes: string;
}

@Component({
  selector: 'app-add-procedure-modal',
  standalone: true,
  imports: [ReactiveFormsModule, BsPipe],
  templateUrl: './add-procedure-modal.component.html',
})
export class AddProcedureModalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly treatment = input.required<Treatment>();
  readonly budgetCode = input.required<string>();
  readonly coveragePercent = input(0);
  readonly saving = input(false);
  readonly serverError = input('');

  readonly close = output<void>();
  readonly save = output<NewItemFormValue>();

  readonly statuses = ITEM_STATUS_OPTIONS.filter((option) => option.value !== 'CANCELLED');
  readonly teeth = [
    '11', '12', '13', '14', '15', '16', '17', '18',
    '21', '22', '23', '24', '25', '26', '27', '28',
    '31', '32', '33', '34', '35', '36', '37', '38',
    '41', '42', '43', '44', '45', '46', '47', '48',
    'GEN',
  ];
  readonly error = signal('');
  readonly subtotal = signal(0);

  readonly form = this.fb.nonNullable.group({
    tooth: ['16', [Validators.required, Validators.maxLength(10)]],
    quantity: [1, [Validators.required, Validators.min(1), Validators.max(20)]],
    discount_percent: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    status: ['PENDING' as ItemStatus, Validators.required],
    technique: [''],
    notes: [''],
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.updateEstimate());
  }

  ngOnInit(): void {
    this.form.patchValue({ technique: this.treatment().technique });
    this.updateEstimate();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) {
      this.close.emit();
    }
  }

  applyCoverage(): void {
    const coverage = Math.min(100, Math.max(0, Number(this.coveragePercent()) || 0));
    this.form.controls.discount_percent.setValue(coverage);
  }

  submit(): void {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos de pieza, cantidad y descuento.');
      return;
    }
    const value = this.form.getRawValue();
    this.save.emit({
      tooth: value.tooth.trim().toUpperCase() || 'GEN',
      quantity: Number(value.quantity),
      discount_percent: Number(value.discount_percent),
      technique: value.technique.trim(),
      status: value.status,
      notes: value.notes.trim(),
    });
  }

  private updateEstimate(): void {
    const value = this.form.getRawValue();
    const gross = Number(this.treatment()?.price ?? 0) * (Number(value.quantity) || 0);
    const discount = Math.min(100, Math.max(0, Number(value.discount_percent) || 0));
    this.subtotal.set(Math.round((gross - (gross * discount) / 100) * 100) / 100);
  }
}
