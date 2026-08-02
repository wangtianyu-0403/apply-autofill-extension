import { describe, expect, it } from 'vitest';
import { convertDatePrecision, flexibleDateSchema } from '../../src/domain/profile/flexible-date';

describe('FlexibleDate', () => {
  it('keeps a day value when the page requires day precision', () => {
    expect(convertDatePrecision({ value: '2024-02-29', precision: 'day' }, 'day')).toEqual({ status: 'ready', value: { value: '2024-02-29', precision: 'day' } });
  });

  it('safely truncates day precision to month precision', () => {
    expect(convertDatePrecision({ value: '2026-08-15', precision: 'day' }, 'month')).toEqual({ status: 'ready', value: { value: '2026-08', precision: 'month' } });
  });

  it('keeps a month value when the page requires month precision', () => {
    expect(convertDatePrecision({ value: '2026-08', precision: 'month' }, 'month')).toEqual({ status: 'ready', value: { value: '2026-08', precision: 'month' } });
  });

  it('requires user input when a month value is used for a day field', () => {
    expect(convertDatePrecision({ value: '2026-08', precision: 'month' }, 'day')).toEqual({ status: 'needs-date-day' });
  });

  it.each(['2026-00', '2026-13', '2025-02-29', '2024-02-30', '2026-2', 'not-a-date'])('rejects invalid date %s', (value) => {
    expect(flexibleDateSchema.safeParse({ value, precision: value.length === 7 ? 'month' : 'day' }).success).toBe(false);
  });

  it('accepts leap-day only in a leap year', () => {
    expect(flexibleDateSchema.safeParse({ value: '2024-02-29', precision: 'day' }).success).toBe(true);
    expect(flexibleDateSchema.safeParse({ value: '2100-02-29', precision: 'day' }).success).toBe(false);
  });
});
