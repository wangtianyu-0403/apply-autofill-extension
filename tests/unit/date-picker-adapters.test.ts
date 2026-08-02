import { describe, expect, it, vi } from 'vitest';
import { AntDayDatePickerAdapter } from '../../src/browser/adapters/ant-day-date-picker.adapter';
import { PhoenixCurrentCheckboxAdapter } from '../../src/browser/adapters/phoenix-current-checkbox.adapter';
import { PhoenixMonthDatePickerAdapter } from '../../src/browser/adapters/phoenix-month-date-picker.adapter';
import type { FieldDescriptor } from '../../src/domain/fields/field.types';

const descriptor = (labelText: string, controlKind: NonNullable<FieldDescriptor['controlKind']>): FieldDescriptor => ({ fieldId: 'field-1', tagName: 'input', inputType: 'text', labelText, required: true, disabled: false, readonly: true, controlKind });

describe('sampled date picker adapters', () => {
  it('selects the exact Ant gridcell and verifies the source input', async () => {
    document.body.innerHTML = '<form><div class="ant-form-item"><label>开始时间</label><span class="ant-calendar-picker"><input data-apply-autofill-id="field-1" readonly class="ant-calendar-picker-input" placeholder="请选择开始时间"></span></div><button id="save">保存</button><button id="add">添加新的工作履历</button></form>';
    const input = document.querySelector<HTMLInputElement>('input')!;
    input.addEventListener('click', () => {
      const layer = document.createElement('div');
      layer.className = 'ant-calendar-picker-container';
      layer.innerHTML = '<input class="ant-calendar-input" placeholder="请选择开始时间"><div class="ant-calendar-date-panel"><a class="ant-calendar-year-select">2026年</a><a class="ant-calendar-month-select">8月</a><table><tr><td role="gridcell" title="2026年7月15日"><span aria-disabled="false">15</span></td><td role="gridcell" title="2026年8月15日"><span aria-disabled="false">15</span></td></tr></table></div>';
      layer.querySelector('[title="2026年8月15日"]')!.addEventListener('click', () => { input.value = '2026-08-15'; });
      document.body.append(layer);
    });
    const save = vi.fn(); const add = vi.fn();
    document.querySelector('#save')!.addEventListener('click', save); document.querySelector('#add')!.addEventListener('click', add);
    const result = await AntDayDatePickerAdapter.fillDate({ element: input }, { value: '2026-08-15', precision: 'day' });
    expect(result.status).toBe('success');
    expect(input.value).toBe('2026-08-15');
    expect(save).not.toHaveBeenCalled(); expect(add).not.toHaveBeenCalled();
  });

  it('navigates the Phoenix year and chooses a unique month without setting input.value directly', async () => {
    document.body.innerHTML = '<div class="form-item--phoenix"><label>开始时间</label><div data-apply-autofill-id="field-1" class="phoenix-select"><span class="phoenix-select__calcEle"></span><input class="phoenix-select__input" value=""></div></div>';
    const control = document.querySelector<HTMLElement>('.phoenix-select')!;
    control.addEventListener('click', () => {
      const layer = document.createElement('div'); layer.className = 'common-unmodeled-layer';
      layer.innerHTML = '<div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><button class="phoenix-calendar-prev-year-btn"></button><span class="phoenix-calendar-month-panel-year-select-content">2025年</span><button class="phoenix-calendar-next-year-btn"></button><button class="phoenix-calendar-month-panel-month">8月</button></div></div>';
      const year = layer.querySelector<HTMLElement>('.phoenix-calendar-month-panel-year-select-content')!;
      layer.querySelector('.phoenix-calendar-next-year-btn')!.addEventListener('click', () => { year.textContent = '2026年'; });
      layer.querySelector('.phoenix-calendar-month-panel-month')!.addEventListener('click', () => { control.querySelector('.phoenix-select__calcEle')!.textContent = '2026-08'; });
      document.body.append(layer);
    });
    const result = await PhoenixMonthDatePickerAdapter.fillDate({ element: control }, { value: '2026-08', precision: 'month' });
    expect(result.status).toBe('success');
    expect(control.querySelector('.phoenix-select__calcEle')?.textContent).toBe('2026-08');
    expect(control.querySelector<HTMLInputElement>('input')?.value).toBe('');
  });

  it('only toggles the current checkbox paired with the same group end date', async () => {
    document.body.innerHTML = '<div class="form" data-group="one"><div class="form-item--phoenix"><label>结束时间</label><div class="phoenix-select"><input></div><div class="phoenix-checkbox"><input type="checkbox"><span class="phoenix-checkbox__realInput"></span><span>至今</span></div></div></div><div class="form" data-group="two"><div class="phoenix-checkbox"><input type="checkbox"><span class="phoenix-checkbox__realInput"></span><span>至今</span></div></div>';
    const group = document.querySelector<HTMLElement>('[data-group="one"]')!;
    const checkbox = group.querySelector<HTMLElement>('.phoenix-checkbox')!;
    const end = group.querySelector<HTMLElement>('.phoenix-select')!;
    checkbox.addEventListener('click', () => { checkbox.querySelector('.phoenix-checkbox__realInput')!.classList.add('phoenix-checkbox__realInput--checked'); end.classList.add('phoenix-select--disabled'); end.querySelector('input')!.disabled = true; });
    const result = await PhoenixCurrentCheckboxAdapter.fillCurrent({ element: checkbox, groupElement: group, endDateElement: end }, true);
    expect(result.status).toBe('success');
    expect(document.querySelector<HTMLInputElement>('[data-group="two"] input')!.checked).toBe(false);
    expect(end.classList.contains('phoenix-select--disabled')).toBe(true);
  });

  it('only claims controls matching the sampled DOM structure', () => {
    document.body.innerHTML = '<span class="ant-calendar-picker"><input class="ant-calendar-picker-input"></span><div class="phoenix-select"></div>';
    expect(AntDayDatePickerAdapter.canHandle(document.querySelector('input')!, descriptor('开始时间', 'ant-day-picker'))).toBe(true);
    expect(PhoenixMonthDatePickerAdapter.canHandle(document.querySelector('.phoenix-select')!, descriptor('开始时间', 'phoenix-month-picker'))).toBe(true);
    expect(PhoenixMonthDatePickerAdapter.canHandle(document.createElement('input'), descriptor('企业名称', 'native-input'))).toBe(false);
  });
});
