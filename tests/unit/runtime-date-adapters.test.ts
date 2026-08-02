import { describe, expect, it } from 'vitest';
import { AntDayDatePickerAdapter } from '../../src/browser/adapters/ant-day-date-picker.adapter';
import { PhoenixMonthDatePickerAdapter } from '../../src/browser/adapters/phoenix-month-date-picker.adapter';
import { createDateFillTrace } from '../../src/domain/records/fill-trace';
import { scanPage } from '../../src/browser/scanner/page-scanner';
import { fillResolvedElement, startFillTransaction } from '../../src/browser/filler/fill';
import { resolveField } from '../../src/browser/locator/runtime-locator';

function visibleRect(element: Element): void {
  Object.defineProperty(element, 'getBoundingClientRect', { value: () => ({ x: 20, y: 20, top: 20, left: 20, right: 220, bottom: 60, width: 200, height: 40, toJSON: () => ({}) }), configurable: true });
}

describe('runtime date activation and reused portals', () => {
  it('opens a reused hidden Ant portal on pointerdown and associates by placeholder', async () => {
    document.body.innerHTML = '<section class="form-cell"><h2>工作履历</h2><div class="form-cell-inner"><div id="field_0" class="ant-form-item"><div class="ant-form-item-label"><label>开始时间</label></div><span class="ant-calendar-picker"><input readonly class="ant-calendar-picker-input" placeholder="请选择开始时间"></span></div></div><button>添加新的工作履历</button></section><div id="other" class="ant-calendar-picker-container"><input class="ant-calendar-input" placeholder="请选择结束时间"><div class="ant-calendar-date-panel"></div></div><div id="target" hidden class="ant-calendar-picker-container"><input class="ant-calendar-input" placeholder="请选择开始时间"><div class="ant-calendar-date-panel"><a class="ant-calendar-year-select">2026年</a><a class="ant-calendar-month-select">8月</a><table><tr><td role="gridcell" title="2026年8月15日"><span class="ant-calendar-date" aria-disabled="false">15</span></td></tr></table></div></div>';
    const scan = scanPage(document); const group = scan.recordGroups[0]!; const field = group.fields.find((item) => item.fieldRole === 'startDate')!;
    const input = document.querySelector<HTMLInputElement>('.ant-calendar-picker-input')!; const target = document.querySelector<HTMLElement>('#target')!;
    [input, target, document.querySelector('#other')!].forEach(visibleRect);
    input.addEventListener('pointerdown', () => { target.hidden = false; });
    target.querySelector('.ant-calendar-date')!.addEventListener('pointerdown', () => { input.value = '2026-08-15'; target.hidden = true; });
    const trace = createDateFillTrace(group.groupId, 'startDate');
    const result = await AntDayDatePickerAdapter.fillDate(field.locator, { value: '2026-08-15', precision: 'day' }, trace);
    expect(result.status).toBe('success'); expect(input.value).toBe('2026-08-15'); expect(target.hidden).toBe(true);
    expect(trace.stages.find((stage) => stage.stage === 'associate-panel')?.status).toBe('success');
  });

  it('opens a reused Phoenix portal from content pointerdown and ignores another panel', async () => {
    document.body.innerHTML = '<section><div>项目经历</div><div class="ux-standard-form"><div class="form"><div class="form-item--phoenix"><div class="form-item__title"><label class="form-item__text">开始时间</label></div><div class="phoenix-select"><span class="phoenix-select__calcEle"></span><div class="phoenix-select__content"></div><div class="phoenix-select__placeHolder">请选择</div><input class="phoenix-select__input"></div></div></div></div><button>添加项目经历</button></section><div id="other" class="common-unmodeled-layer"><div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><span class="phoenix-calendar-month-panel-year-select-content">2024年</span></div></div></div><div id="target" hidden class="common-unmodeled-layer"><div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><span class="phoenix-calendar-month-panel-year-select-content">2026年</span><button class="phoenix-calendar-month-panel-month">8月</button></div></div></div>';
    const scan = scanPage(document); const group = scan.recordGroups[0]!; const field = group.fields.find((item) => item.fieldRole === 'startDate')!;
    const control = document.querySelector<HTMLElement>('.phoenix-select')!; const content = control.querySelector<HTMLElement>('.phoenix-select__content')!; const target = document.querySelector<HTMLElement>('#target')!;
    [control, content, target, document.querySelector('#other')!].forEach(visibleRect);
    content.addEventListener('pointerdown', () => { target.hidden = false; });
    target.querySelector('.phoenix-calendar-month-panel-month')!.addEventListener('pointerdown', () => { control.querySelector('.phoenix-select__calcEle')!.textContent = '2026-08'; target.hidden = true; });
    const trace = createDateFillTrace(group.groupId, 'startDate');
    const result = await PhoenixMonthDatePickerAdapter.fillDate(field.locator, { value: '2026-08', precision: 'month' }, trace);
    expect(result.status).toBe('success'); expect(control.querySelector('.phoenix-select__calcEle')?.textContent).toBe('2026-08');
    expect(document.querySelector('#other .phoenix-calendar-month-panel-year-select-content')?.textContent).toBe('2024年');
  });

  it('re-resolves an Ant date after a company change replaces the entire record DOM', async () => {
    document.body.innerHTML = '<section class="form-cell"><h2>工作履历</h2><div class="form-cell-inner"><div id="company_0" class="ant-form-item"><div class="ant-form-item-label"><label>企业名称</label></div><input class="ant-input" placeholder="请填写企业名称"></div><div id="start_0" class="ant-form-item"><div class="ant-form-item-label"><label>开始时间</label></div><span class="ant-calendar-picker"><input readonly class="ant-calendar-picker-input" placeholder="请选择开始时间"></span></div></div><button>添加新的工作履历</button></section><div id="target" hidden class="ant-calendar-picker-container"><input class="ant-calendar-input" placeholder="请选择开始时间"><div class="ant-calendar-date-panel"><a class="ant-calendar-year-select">2026年</a><a class="ant-calendar-month-select">8月</a><table><tr><td role="gridcell" title="2026年8月15日"><span class="ant-calendar-date">15</span></td></tr></table></div></div>';
    const scan = scanPage(document); const group = scan.recordGroups[0]!;
    const company = group.fields.find((item) => item.fieldRole === 'companyName')!; const date = group.fields.find((item) => item.fieldRole === 'startDate')!;
    const original = document.querySelector<HTMLElement>('.form-cell-inner')!;
    const bindDate = (root: ParentNode) => {
      const input = root.querySelector<HTMLInputElement>('.ant-calendar-picker-input')!; const target = document.querySelector<HTMLElement>('#target')!;
      input.addEventListener('pointerdown', () => { target.hidden = false; });
      target.querySelector('.ant-calendar-date')!.addEventListener('pointerdown', () => { input.value = '2026-08-15'; target.hidden = true; }, { once: true });
    };
    original.querySelector('input:not([readonly])')!.addEventListener('change', () => {
      const replacement = original.cloneNode(true) as HTMLElement;
      replacement.querySelectorAll('[data-apply-autofill-id]').forEach((element) => element.removeAttribute('data-apply-autofill-id'));
      original.replaceWith(replacement); bindDate(replacement);
    });
    visibleRect(document.querySelector('#target')!);
    startFillTransaction(); expect(fillResolvedElement(resolveField(company.locator)!, company.fieldId, '虚构公司', company.locator)).toBe(true);
    expect(original.isConnected).toBe(false); expect(resolveField(date.locator)).toBeInstanceOf(HTMLInputElement);
    const trace = createDateFillTrace(group.groupId, 'startDate');
    const result = await AntDayDatePickerAdapter.fillDate(date.locator, { value: '2026-08-15', precision: 'day' }, trace);
    expect(result.status).toBe('success'); expect(resolveField(date.locator)).toHaveProperty('value', '2026-08-15');
  });
});
