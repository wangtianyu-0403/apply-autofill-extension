import { z } from 'zod';

export type DatePrecision = 'month' | 'day';

const monthValue = /^\d{4}-(0[1-9]|1[0-2])$/u;
const dayValue = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/u;

function isRealDay(value: string): boolean {
  if (!dayValue.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
}

export const flexibleDateSchema = z.discriminatedUnion('precision', [
  z.object({ value: z.string().regex(monthValue), precision: z.literal('month') }).strict(),
  z.object({ value: z.string().refine(isRealDay, 'Invalid calendar date'), precision: z.literal('day') }).strict(),
]);

export type FlexibleDate = z.infer<typeof flexibleDateSchema>;
export type DateConversionResult =
  | { status: 'ready'; value: FlexibleDate }
  | { status: 'needs-date-day' };

export function convertDatePrecision(value: FlexibleDate, required: DatePrecision): DateConversionResult {
  const parsed = flexibleDateSchema.parse(value);
  if (parsed.precision === required) return { status: 'ready', value: parsed };
  if (parsed.precision === 'day' && required === 'month') {
    return { status: 'ready', value: { value: parsed.value.slice(0, 7), precision: 'month' } };
  }
  return { status: 'needs-date-day' };
}

export function flexibleDateFromLegacy(value: string | undefined): FlexibleDate | undefined {
  if (!value) return undefined;
  const precision: DatePrecision = value.length === 7 ? 'month' : 'day';
  return flexibleDateSchema.parse({ value, precision });
}

export function compareFlexibleDates(left: FlexibleDate, right: FlexibleDate): number {
  const leftStart = left.precision === 'month' ? `${left.value}-01` : left.value;
  const rightEnd = right.precision === 'month' ? `${right.value}-31` : right.value;
  return leftStart.localeCompare(rightEnd);
}
