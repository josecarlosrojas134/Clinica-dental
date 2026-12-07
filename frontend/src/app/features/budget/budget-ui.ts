import { InstallmentStatus, ItemStatus } from '../../core/models';

export const ITEM_STATUS_OPTIONS: { value: ItemStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pendiente' },
  { value: 'IN_PROGRESS', label: 'En proceso' },
  { value: 'LAB', label: 'Pend. laboratorio' },
  { value: 'COMPLETED', label: 'Realizado' },
  { value: 'CANCELLED', label: 'Cancelado' },
];

export function itemStatusClass(status: ItemStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-mint-soft text-mint-dark';
    case 'IN_PROGRESS':
      return 'bg-primary-soft text-primary';
    case 'LAB':
      return 'bg-amber-soft text-amber-dark';
    case 'CANCELLED':
      return 'bg-coral-soft text-coral-dark';
    default:
      return 'bg-surface-high text-muted';
  }
}

export function itemStatusIcon(status: ItemStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'done_all';
    case 'IN_PROGRESS':
      return 'refresh';
    case 'LAB':
      return 'precision_manufacturing';
    case 'CANCELLED':
      return 'block';
    default:
      return 'schedule';
  }
}

export function installmentStatusClass(status: InstallmentStatus): string {
  switch (status) {
    case 'PAID':
      return 'bg-mint-soft text-mint-dark';
    case 'PARTIAL':
      return 'bg-amber-soft text-amber-dark';
    case 'OVERDUE':
      return 'bg-coral-soft text-coral-dark';
    default:
      return 'bg-surface-high text-muted';
  }
}

export function installmentIcon(status: InstallmentStatus, method?: string | null): string {
  if (status === 'PAID') {
    if (method === 'TRANSFER' || method === 'QR') return 'account_balance';
    return 'credit_card';
  }
  if (status === 'OVERDUE') return 'error';
  if (status === 'PARTIAL') return 'hourglass_top';
  if (status === 'PENDING') return 'schedule';
  return 'event_available';
}
