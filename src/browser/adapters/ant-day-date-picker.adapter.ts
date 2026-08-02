import type { FlexibleDate } from '../../domain/profile/flexible-date';
import type { DatePickerAdapter, ElementLocator, FillResult } from './date-picker.types';
import { waitFor } from './date-picker.types';

function parseAntDate(value: string): string | undefined {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/u.test(trimmed)) return trimmed;
  const slash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/u.exec(trimmed);
  const chinese = /^(\d{4})年(\d{1,2})月(\d{1,2})日$/u.exec(trimmed);
  const match = slash ?? chinese;
  return match ? `${match[1]}-${match[2]!.padStart(2, '0')}-${match[3]!.padStart(2, '0')}` : undefined;
}

function sourceInput(locator: ElementLocator): HTMLInputElement | undefined {
  if (locator.element instanceof HTMLInputElement) return locator.element;
  return locator.element.querySelector<HTMLInputElement>('.ant-calendar-picker-input') ?? undefined;
}

function panelMonth(panel: Element): { year: number; month: number } | undefined {
  const year = Number.parseInt(panel.querySelector('.ant-calendar-year-select')?.textContent ?? '', 10);
  const month = Number.parseInt(panel.querySelector('.ant-calendar-month-select')?.textContent ?? '', 10);
  return Number.isFinite(year) && Number.isFinite(month) ? { year, month } : undefined;
}

async function navigate(layer: Element, target: FlexibleDate): Promise<boolean> {
  const [targetYear, targetMonth] = target.value.split('-').map(Number);
  const initial = panelMonth(layer.querySelector('.ant-calendar-date-panel') ?? layer);
  if (!initial || Math.abs((targetYear! - initial.year) * 12 + targetMonth! - initial.month) > 240) return false;
  const deadline = Date.now() + 8_000;
  for (let attempts = 0; attempts <= 240; attempts++) {
    if (Date.now() >= deadline) return false;
    const panel = layer.querySelector('.ant-calendar-date-panel');
    if (!panel) return false;
    const current = panelMonth(panel);
    if (!current) return false;
    const difference = (targetYear! - current.year) * 12 + targetMonth! - current.month;
    if (difference === 0) return true;
    const selector = difference > 11 ? '.ant-calendar-next-year-btn' : difference < -11 ? '.ant-calendar-prev-year-btn' : difference > 0 ? '.ant-calendar-next-month-btn' : '.ant-calendar-prev-month-btn';
    const button = panel.querySelector<HTMLElement>(selector);
    if (!button) return false;
    button.click();
    const changed = await waitFor(() => {
      const next = layer.querySelector('.ant-calendar-date-panel');
      const nextMonth = next ? panelMonth(next) : undefined;
      return nextMonth && (nextMonth.year !== current.year || nextMonth.month !== current.month) ? nextMonth : undefined;
    }, Math.min(1_000, deadline - Date.now()));
    if (!changed) return false;
  }
  return false;
}

export const AntDayDatePickerAdapter: DatePickerAdapter = {
  id: 'ant-day-date-picker',
  requiredPrecision: 'day',
  canHandle(element, descriptor) {
    return descriptor.controlKind === 'ant-day-picker' && /开始时间|结束时间/u.test(descriptor.labelText ?? '') && Boolean(element.closest('.ant-calendar-picker'));
  },
  async fillDate(locator, value): Promise<FillResult> {
    if (value.precision !== 'day') return { status: 'needs-date-day', message: '页面要求精确到日，请补充具体日期。' };
    const input = sourceInput(locator);
    if (!input) return { status: 'unsupported-control' };
    const before = new Set(document.querySelectorAll('.ant-calendar-picker-container'));
    input.click();
    const wantedPlaceholder = input.placeholder;
    const visible = (candidate: HTMLElement) => !candidate.hidden && candidate.getAttribute('aria-hidden') !== 'true' && candidate.style.display !== 'none';
    const layer = await waitFor(() => Array.from(document.querySelectorAll<HTMLElement>('.ant-calendar-picker-container')).find((candidate) => visible(candidate) && !before.has(candidate) && (!wantedPlaceholder || candidate.querySelector<HTMLInputElement>('.ant-calendar-input')?.placeholder === wantedPlaceholder)) ?? Array.from(document.querySelectorAll<HTMLElement>('.ant-calendar-picker-container')).find((candidate) => visible(candidate) && (!wantedPlaceholder || candidate.querySelector<HTMLInputElement>('.ant-calendar-input')?.placeholder === wantedPlaceholder)));
    if (!layer || !(await navigate(layer, value))) return { status: 'fill-failed', message: '无法导航到目标年月。' };
    const panel = layer.querySelector('.ant-calendar-date-panel');
    if (!panel) return { status: 'fill-failed' };
    const [year, month, day] = value.value.split('-').map(Number);
    const title = `${year}年${month}月${day}日`;
    const cells = Array.from(panel.querySelectorAll<HTMLElement>('td[role="gridcell"]')).filter((cell) => cell.title === title && cell.getAttribute('aria-disabled') !== 'true' && cell.querySelector('[aria-disabled="true"]') === null);
    if (cells.length !== 1) return { status: 'fill-failed', message: '目标日期不是唯一可选项。' };
    cells[0]!.click();
    const verified = await waitFor(() => this.verifyDate(locator, value).then((valid) => valid ? true : undefined), 1_000);
    return verified ? { status: 'success' } : { status: 'fill-failed', message: '控件显示值与目标日期不一致。' };
  },
  readDate(locator) {
    const parsed = parseAntDate(sourceInput(locator)?.value ?? '');
    return Promise.resolve(parsed ? { value: parsed, precision: 'day' as const } : null);
  },
  async verifyDate(locator, expected) {
    const actual = await this.readDate(locator);
    return expected.precision === 'day' && actual?.value === expected.value;
  },
};
