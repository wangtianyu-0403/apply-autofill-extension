import type { FieldDescriptor } from '../../domain/fields/field.types';
import type { DatePrecision, FlexibleDate } from '../../domain/profile/flexible-date';

export interface ElementLocator {
  element: Element;
  groupElement?: Element;
  endDateElement?: Element;
}

export interface FillResult {
  status: 'success' | 'fill-failed' | 'unsupported-control' | 'needs-date-day';
  message?: string;
}

export interface DatePickerAdapter {
  id: string;
  requiredPrecision: DatePrecision;
  canHandle(element: Element, descriptor: FieldDescriptor): boolean;
  fillDate(locator: ElementLocator, value: FlexibleDate): Promise<FillResult>;
  readDate(locator: ElementLocator): Promise<FlexibleDate | null>;
  verifyDate(locator: ElementLocator, expected: FlexibleDate): Promise<boolean>;
}

export async function waitFor<T>(read: () => T | undefined | Promise<T | undefined>, timeoutMs = 8_000): Promise<T | undefined> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const value = await read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return undefined;
}
