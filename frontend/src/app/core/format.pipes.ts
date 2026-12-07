import { Pipe, PipeTransform } from '@angular/core';

import { formatBs, formatDate, formatDateTime, formatPercent } from './format';

@Pipe({ name: 'bs', standalone: true })
export class BsPipe implements PipeTransform {
  transform(value: number | string | null | undefined): string {
    return formatBs(value);
  }
}

@Pipe({ name: 'dateShort', standalone: true })
export class DateShortPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatDate(value);
  }
}

@Pipe({ name: 'percent', standalone: true })
export class PercentPipe implements PipeTransform {
  transform(value: number | string | null | undefined): string {
    return formatPercent(value);
  }
}

@Pipe({ name: 'dateTime', standalone: true })
export class DateTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatDateTime(value);
  }
}
