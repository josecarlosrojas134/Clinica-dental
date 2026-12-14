export const AGENDA_START_HOUR = 7;
export const AGENDA_END_HOUR = 21;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function startOfWeek(iso: string): string {
  const date = parseIsoDate(iso);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return toIsoDate(date);
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function weekdayShort(iso: string): string {
  return new Intl.DateTimeFormat('es-BO', { weekday: 'short' })
    .format(parseIsoDate(iso))
    .replace('.', '');
}

export function weekdayLong(iso: string): string {
  return new Intl.DateTimeFormat('es-BO', { weekday: 'long' }).format(parseIsoDate(iso));
}

export function dayNumber(iso: string): string {
  return String(parseIsoDate(iso).getDate());
}

export function monthLabel(iso: string): string {
  const label = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' }).format(
    parseIsoDate(iso),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function longDate(iso: string): string {
  return new Intl.DateTimeFormat('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseIsoDate(iso));
}

export function timeOf(value: string): string {
  return value.length >= 16 ? value.slice(11, 16) : '';
}

export function endTimeOf(value: string): string {
  return timeOf(value);
}

export function hourOf(value: string): number {
  return Number(value.slice(11, 13));
}

export function isoDateTime(isoDate: string, time: string): string {
  return `${isoDate}T${time.length === 5 ? `${time}:00` : time}`;
}

export function agendaHours(): number[] {
  return Array.from(
    { length: AGENDA_END_HOUR - AGENDA_START_HOUR },
    (_, index) => AGENDA_START_HOUR + index,
  );
}

export function formatHour(hour: number): string {
  return `${pad(hour)}:00`;
}
