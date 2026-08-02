import type { FlexibleDate } from '../../domain/profile/flexible-date';
import { addDateStage, type DateFillTrace, type DateTraceFinalStatus } from '../../domain/records/fill-trace';
import { resolveField, resolveGroup, type ElementLocator } from '../locator/runtime-locator';
import { associatePortal, dispatchUserActivation, isActuallyVisible, snapshotPortals } from '../interactions/user-activation';
import type { DatePickerAdapter, FillResult } from './date-picker.types';
import { waitFor } from './date-picker.types';

function displayedValue(element: Element): string | undefined {
  const values = [element.querySelector('.phoenix-select__calcEle')?.textContent, element.querySelector('.phoenix-select__tipEle')?.textContent, element.querySelector<HTMLInputElement>('.phoenix-select__input')?.value];
  return values.map((item) => item?.trim()).find((item) => /^\d{4}-(0[1-9]|1[0-2])$/u.test(item ?? ''));
}

function fail(trace: DateFillTrace, status: DateTraceFinalStatus, message: string, stage?: Parameters<typeof addDateStage>[1]): FillResult {
  trace.finalStatus = status; if (stage) addDateStage(trace, stage, 'failed', message); return { status, message, trace };
}

async function openPanel(control: HTMLElement, trace: DateFillTrace): Promise<HTMLElement | FillResult> {
  if (control.classList.contains('phoenix-select--disabled') || control.querySelector('input:disabled')) return fail(trace, 'control-not-found', 'Phoenix 日期控件当前为 disabled', 'resolve-control');
  const snapshots = snapshotPortals('.common-unmodeled-layer');
  const targets = [control.querySelector<HTMLElement>('.phoenix-select__content'), control, control.querySelector<HTMLElement>('.phoenix-select__placeHolder')].filter((item): item is HTMLElement => Boolean(item));
  for (const target of targets) {
    await dispatchUserActivation(target); addDateStage(trace, 'dispatch-open', 'success', `已激活 ${target.className || target.tagName}`);
    const association = await waitFor(() => { const found = associatePortal('.common-unmodeled-layer', snapshots, control, '.phoenix-date-picker .phoenix-calendar-month-panel'); return found.candidateCount > 0 ? found : undefined; }, 1_500);
    if (!association) continue;
    addDateStage(trace, 'wait-panel', 'success', `发现 ${association.candidateCount} 个候选面板`);
    if (!association.portal || association.ambiguous) return fail(trace, 'panel-not-associated', '多个 Phoenix 弹层无法唯一关联当前字段', 'associate-panel');
    addDateStage(trace, 'associate-panel', 'success', '已通过可见性变化和位置关联月份面板'); return association.portal;
  }
  return fail(trace, 'panel-not-opened', '完整用户激活序列后未出现 Phoenix 月份面板', 'wait-panel');
}

async function navigateYear(portal: HTMLElement, targetYear: number, trace: DateFillTrace): Promise<boolean> {
  const read = () => Number.parseInt(portal.querySelector('.phoenix-calendar-month-panel-year-select-content')?.textContent ?? '', 10);
  const initial = read(); if (!Number.isFinite(initial) || Math.abs(targetYear - initial) > 100) return false;
  const deadline = Date.now() + 8_000;
  for (let attempts = 0; attempts <= 100 && Date.now() < deadline; attempts++) {
    const year = read(); if (year === targetYear) { addDateStage(trace, 'navigate-year', 'success', attempts ? '年份导航完成' : '无需切换年份'); return true; }
    const button = portal.querySelector<HTMLElement>(year < targetYear ? '.phoenix-calendar-next-year-btn' : '.phoenix-calendar-prev-year-btn'); if (!button) return false;
    await dispatchUserActivation(button);
    const changed = await waitFor(() => read() !== year ? true : undefined, Math.min(1_000, deadline - Date.now())); if (!changed) return false;
  }
  return false;
}

export const PhoenixMonthDatePickerAdapter: DatePickerAdapter = {
  id: 'phoenix-month-date-picker', requiredPrecision: 'month',
  canHandle(element, descriptor) { return descriptor.controlKind === 'phoenix-month-picker' && /开始时间|结束时间/u.test(descriptor.labelText ?? '') && Boolean(element.matches('.phoenix-select') || element.closest('.phoenix-select')); },
  async fillDate(locator: ElementLocator, value: FlexibleDate, trace: DateFillTrace): Promise<FillResult> {
    trace.adapterId = this.id; const target = value.precision === 'day' ? value.value.slice(0, 7) : value.value;
    const group = resolveGroup(locator, document); if (!group) return fail(trace, 'group-not-found', '项目记录已变化且无法唯一重新定位', 'resolve-group'); addDateStage(trace, 'resolve-group', 'success');
    const control = resolveField(locator, document); if (!(control instanceof HTMLElement) || !control.matches('.phoenix-select')) return fail(trace, 'control-not-found', '重渲染后 Phoenix 日期控件无法唯一解析', 'resolve-control'); addDateStage(trace, 'resolve-control', 'success');
    const opened = await openPanel(control, trace); if (!(opened instanceof HTMLElement)) return opened;
    const [targetYear, targetMonth] = target.split('-').map(Number); if (!(await navigateYear(opened, targetYear!, trace))) return fail(trace, 'navigation-failed', '年份导航失败');
    addDateStage(trace, 'navigate-month', 'success', '月份面板已显示');
    const months = Array.from(opened.querySelectorAll<HTMLElement>('.phoenix-calendar-month-panel-month')).filter((item) => item.textContent?.trim() === `${targetMonth}月`);
    if (months.length !== 1) return fail(trace, 'option-not-found', '未找到唯一目标月份', 'select-date');
    await dispatchUserActivation(months[0]!); addDateStage(trace, 'select-date', 'success');
    await waitFor(() => { const current = resolveField(locator, document); return current && (displayedValue(current) === target || !isActuallyVisible(opened)) ? true : undefined; }, 1_500);
    if (!(await this.verifyDate(locator, { value: target, precision: 'month' }))) return fail(trace, 'verification-failed', '重新定位后的 Phoenix 控件未显示目标 YYYY-MM', 'verify-value');
    addDateStage(trace, 'verify-value', 'success'); trace.finalStatus = 'success'; return { status: 'success', trace };
  },
  readDate(locator) { const control = resolveField(locator, document); const value = control ? displayedValue(control) : undefined; return Promise.resolve(value ? { value, precision: 'month' as const } : null); },
  async verifyDate(locator, expected) { const actual = await this.readDate(locator); const target = expected.precision === 'day' ? expected.value.slice(0, 7) : expected.value; return actual?.value === target; },
};
