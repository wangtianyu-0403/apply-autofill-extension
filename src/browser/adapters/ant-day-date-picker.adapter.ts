import type { FlexibleDate } from '../../domain/profile/flexible-date';
import { addDateStage, type DateFillTrace, type DateTraceFinalStatus } from '../../domain/records/fill-trace';
import { resolveField, resolveGroup, type ElementLocator } from '../locator/runtime-locator';
import { associatePortal, dispatchUserActivation, isActuallyVisible, snapshotPortals } from '../interactions/user-activation';
import type { DatePickerAdapter, FillResult } from './date-picker.types';
import { waitFor } from './date-picker.types';

function parseAntDate(value: string): string | undefined {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/u.test(trimmed)) return trimmed;
  const match = /^(\d{4})[/]?(\d{1,2})[/]?(\d{1,2})$/u.exec(trimmed) ?? /^(\d{4})年(\d{1,2})月(\d{1,2})日$/u.exec(trimmed);
  return match ? `${match[1]}-${match[2]!.padStart(2, '0')}-${match[3]!.padStart(2, '0')}` : undefined;
}

function fail(trace: DateFillTrace, status: DateTraceFinalStatus, message: string, stage?: Parameters<typeof addDateStage>[1]): FillResult {
  trace.finalStatus = status;
  if (stage) addDateStage(trace, stage, 'failed', message);
  return { status, message, trace };
}

function panelMonth(portal: Element): { year: number; month: number } | undefined {
  const year = Number.parseInt(portal.querySelector('.ant-calendar-year-select')?.textContent ?? '', 10);
  const month = Number.parseInt(portal.querySelector('.ant-calendar-month-select')?.textContent ?? '', 10);
  return Number.isFinite(year) && Number.isFinite(month) ? { year, month } : undefined;
}

async function navigate(portal: HTMLElement, target: FlexibleDate, trace: DateFillTrace): Promise<boolean> {
  const [targetYear, targetMonth] = target.value.split('-').map(Number);
  const initial = panelMonth(portal);
  if (!initial || Math.abs((targetYear! - initial.year) * 12 + targetMonth! - initial.month) > 240) return false;
  const deadline = Date.now() + 8_000;
  let usedYear = false; let usedMonth = false;
  for (let attempts = 0; attempts <= 240 && Date.now() < deadline; attempts++) {
    const current = panelMonth(portal); if (!current) return false;
    const difference = (targetYear! - current.year) * 12 + targetMonth! - current.month;
    if (difference === 0) { addDateStage(trace, 'navigate-year', 'success', usedYear ? '年份导航完成' : '无需切换年份'); addDateStage(trace, 'navigate-month', 'success', usedMonth ? '月份导航完成' : '无需切换月份'); return true; }
    const yearJump = Math.abs(difference) >= 12;
    const selector = yearJump ? (difference > 0 ? '.ant-calendar-next-year-btn' : '.ant-calendar-prev-year-btn') : (difference > 0 ? '.ant-calendar-next-month-btn' : '.ant-calendar-prev-month-btn');
    const button = portal.querySelector<HTMLElement>(selector); if (!button) return false;
    if (yearJump) usedYear = true; else usedMonth = true;
    await dispatchUserActivation(button);
    const changed = await waitFor(() => { const next = panelMonth(portal); return next && (next.year !== current.year || next.month !== current.month) ? true : undefined; }, Math.min(1_000, deadline - Date.now()));
    if (!changed) return false;
  }
  return false;
}

async function openPanel(locator: ElementLocator, input: HTMLInputElement, trace: DateFillTrace): Promise<HTMLElement | FillResult> {
  const snapshots = snapshotPortals('.ant-calendar-picker-container');
  const targets = [input, input.closest<HTMLElement>('.ant-calendar-picker')].filter((item): item is HTMLElement => Boolean(item));
  for (const target of targets) {
    await dispatchUserActivation(target); addDateStage(trace, 'dispatch-open', 'success', `已激活 ${target === input ? 'Input' : 'Picker'}`);
    const association = await waitFor(() => { const found = associatePortal('.ant-calendar-picker-container', snapshots, input, '.ant-calendar-date-panel', input.placeholder); return found.candidateCount > 0 ? found : undefined; }, 1_500);
    if (!association) continue;
    addDateStage(trace, 'wait-panel', 'success', `发现 ${association.candidateCount} 个候选面板`);
    if (!association.portal || association.ambiguous) return fail(trace, 'panel-not-associated', '多个面板无法唯一关联当前日期字段', 'associate-panel');
    addDateStage(trace, 'associate-panel', 'success', '已通过 placeholder、可见性变化和位置关联面板');
    return association.portal;
  }
  return fail(trace, 'panel-not-opened', '用户激活后未出现可见 Ant 日期面板', 'wait-panel');
}

export const AntDayDatePickerAdapter: DatePickerAdapter = {
  id: 'ant-day-date-picker', requiredPrecision: 'day',
  canHandle(element, descriptor) { return descriptor.controlKind === 'ant-day-picker' && /开始时间|结束时间/u.test(descriptor.labelText ?? '') && Boolean(element.closest('.ant-calendar-picker')); },
  async fillDate(locator, value, trace) {
    trace.adapterId = this.id;
    if (value.precision !== 'day') return fail(trace, 'needs-date-day', '页面要求年月日，本地资料只有年月');
    const group = resolveGroup(locator, document); if (!group) return fail(trace, 'group-not-found', '经历区域已变化且无法唯一重新定位', 'resolve-group');
    addDateStage(trace, 'resolve-group', 'success');
    const resolved = resolveField(locator, document);
    if (!(resolved instanceof HTMLInputElement)) return fail(trace, 'control-not-found', '经历区域重渲染后日期控件无法唯一解析', 'resolve-control');
    addDateStage(trace, 'resolve-control', 'success');
    const opened = await openPanel(locator, resolved, trace); if (!(opened instanceof HTMLElement)) return opened;
    if (!(await navigate(opened, value, trace))) return fail(trace, 'navigation-failed', '无法在安全边界内导航到目标年月');
    const [year, month, day] = value.value.split('-').map(Number); const title = `${year}年${month}月${day}日`;
    const cells = Array.from(opened.querySelectorAll<HTMLElement>('td[role="gridcell"]')).filter((cell) => cell.title === title && cell.getAttribute('aria-disabled') !== 'true' && !cell.querySelector('[aria-disabled="true"]'));
    if (cells.length !== 1) return fail(trace, 'option-not-found', '未找到唯一且可用的目标日期', 'select-date');
    await dispatchUserActivation(cells[0]!.querySelector<HTMLElement>('.ant-calendar-date') ?? cells[0]!); addDateStage(trace, 'select-date', 'success');
    await waitFor(() => { const current = resolveField(locator, document); return current instanceof HTMLInputElement && (parseAntDate(current.value) === value.value || !isActuallyVisible(opened)) ? true : undefined; }, 1_500);
    const verified = await this.verifyDate(locator, value);
    if (!verified) return fail(trace, 'verification-failed', '重新定位后的源字段值未通过 YYYY-MM-DD 验证', 'verify-value');
    addDateStage(trace, 'verify-value', 'success'); trace.finalStatus = 'success'; return { status: 'success', trace };
  },
  readDate(locator) { const resolved = resolveField(locator, document); const parsed = resolved instanceof HTMLInputElement ? parseAntDate(resolved.value) : undefined; return Promise.resolve(parsed ? { value: parsed, precision: 'day' as const } : null); },
  async verifyDate(locator, expected) { const actual = await this.readDate(locator); return expected.precision === 'day' && actual?.value === expected.value; },
};
