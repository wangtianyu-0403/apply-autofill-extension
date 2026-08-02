import { describe, expect, it } from 'vitest';
import { AntDayDatePickerAdapter } from '../../src/browser/adapters/ant-day-date-picker.adapter';
import { PhoenixMonthDatePickerAdapter } from '../../src/browser/adapters/phoenix-month-date-picker.adapter';
import type { FieldDescriptor } from '../../src/domain/fields/field.types';

const descriptor = (labelText: string, controlKind: NonNullable<FieldDescriptor['controlKind']>): FieldDescriptor => ({
  fieldId: 'field-1', tagName: 'input', inputType: 'text', labelText,
  required: true, disabled: false, readonly: true, controlKind,
});

describe('sampled date picker adapter guards', () => {
  it('only claims Ant day pickers with a sampled date role', () => {
    document.body.innerHTML = '<span class="ant-calendar-picker"><input class="ant-calendar-picker-input"></span>';
    const input = document.querySelector('input')!;
    expect(AntDayDatePickerAdapter.canHandle(input, descriptor('开始时间', 'ant-day-picker'))).toBe(true);
    expect(AntDayDatePickerAdapter.canHandle(input, descriptor('企业名称', 'native-input'))).toBe(false);
  });

  it('only claims Phoenix month pickers with a sampled date role', () => {
    document.body.innerHTML = '<div class="phoenix-select"></div>';
    const select = document.querySelector('.phoenix-select')!;
    expect(PhoenixMonthDatePickerAdapter.canHandle(select, descriptor('结束时间', 'phoenix-month-picker'))).toBe(true);
    expect(PhoenixMonthDatePickerAdapter.canHandle(document.createElement('input'), descriptor('项目名称', 'native-input'))).toBe(false);
  });
});
