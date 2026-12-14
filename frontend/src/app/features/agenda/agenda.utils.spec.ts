import {
  addDays,
  agendaHours,
  dayNumber,
  formatHour,
  hourOf,
  isoDateTime,
  longDate,
  monthLabel,
  parseIsoDate,
  startOfWeek,
  timeOf,
  toIsoDate,
  weekDays,
} from './agenda.utils';

describe('agenda.utils', () => {
  it('convierte entre ISO y Date sin desfase de zona horaria', () => {
    const parsed = parseIsoDate('2026-03-09');

    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(2);
    expect(parsed.getDate()).toBe(9);
    expect(toIsoDate(parsed)).toBe('2026-03-09');
  });

  it('suma y resta días cruzando fin de mes', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('calcula el lunes de la semana', () => {
    expect(startOfWeek('2026-03-09')).toBe('2026-03-09');
    expect(startOfWeek('2026-03-15')).toBe('2026-03-09');
    expect(startOfWeek('2026-03-08')).toBe('2026-03-02');
  });

  it('devuelve los siete días de la semana en orden', () => {
    expect(weekDays('2026-03-11')).toEqual([
      '2026-03-09',
      '2026-03-10',
      '2026-03-11',
      '2026-03-12',
      '2026-03-13',
      '2026-03-14',
      '2026-03-15',
    ]);
  });

  it('extrae hora y número de día', () => {
    expect(hourOf('2026-03-09T14:30:00-04:00')).toBe(14);
    expect(timeOf('2026-03-09T14:30:00-04:00')).toBe('14:30');
    expect(timeOf('')).toBe('');
    expect(dayNumber('2026-03-09')).toBe('9');
  });

  it('arma la fecha y hora que espera la API', () => {
    expect(isoDateTime('2026-03-09', '09:00')).toBe('2026-03-09T09:00:00');
    expect(isoDateTime('2026-03-09', '09:00:00')).toBe('2026-03-09T09:00:00');
  });

  it('genera las horas de la agenda entre 07:00 y 20:00', () => {
    const hours = agendaHours();

    expect(hours[0]).toBe(7);
    expect(hours[hours.length - 1]).toBe(20);
    expect(hours).toHaveLength(14);
    expect(formatHour(7)).toBe('07:00');
    expect(formatHour(20)).toBe('20:00');
  });

  it('formatea etiquetas en español', () => {
    expect(monthLabel('2026-03-09')).toContain('2026');
    expect(longDate('2026-03-09').toLowerCase()).toContain('lunes');
  });
});
