import type { FieldDescriptor } from '../../domain/fields/field.types';
import type { DatePickerAdapter } from './date-picker.types';
import { AntDayDatePickerAdapter } from './ant-day-date-picker.adapter';
import { PhoenixMonthDatePickerAdapter } from './phoenix-month-date-picker.adapter';

const componentAdapters: DatePickerAdapter[] = [AntDayDatePickerAdapter, PhoenixMonthDatePickerAdapter];

export function selectDatePickerAdapter(element: Element, descriptor: FieldDescriptor, profileAdapterId?: string): DatePickerAdapter | undefined {
  const explicit = profileAdapterId === 'ant-day-work-history' ? AntDayDatePickerAdapter : profileAdapterId === 'phoenix-month-project-history' ? PhoenixMonthDatePickerAdapter : undefined;
  if (explicit?.canHandle(element, descriptor)) return explicit;
  return componentAdapters.find((adapter) => adapter.canHandle(element, descriptor));
}
