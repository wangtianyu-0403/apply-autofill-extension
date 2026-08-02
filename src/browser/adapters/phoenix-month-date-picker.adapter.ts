import type { DatePickerAdapter, ElementLocator, FillResult } from './date-picker.types';
import { waitFor } from './date-picker.types';

function control(locator: ElementLocator): HTMLElement | undefined {
  if (locator.element instanceof HTMLElement && locator.element.matches('.phoenix-select')) return locator.element;
  return locator.element.closest<HTMLElement>('.phoenix-select') ?? undefined;
}

function displayedValue(element: Element): string | undefined {
  const values = [element.querySelector('.phoenix-select__calcEle')?.textContent, element.querySelector('.phoenix-select__tipEle')?.textContent, element.querySelector<HTMLInputElement>('.phoenix-select__input')?.value];
  return values.map((item) => item?.trim()).find((item) => /^\d{4}-(0[1-9]|1[0-2])$/u.test(item ?? ''));
}

export const PhoenixMonthDatePickerAdapter: DatePickerAdapter = {
  id: 'phoenix-month-date-picker',
  requiredPrecision: 'month',
  canHandle(element, descriptor) {
    return descriptor.controlKind === 'phoenix-month-picker' && /开始时间|结束时间/u.test(descriptor.labelText ?? '') && Boolean(element.matches('.phoenix-select') || element.closest('.phoenix-select'));
  },
  async fillDate(locator, value): Promise<FillResult> {
    const target = value.precision === 'day' ? value.value.slice(0, 7) : value.value;
    const element = control(locator);
    if (!element) return { status: 'unsupported-control' };
    const before = new Set(document.querySelectorAll('.common-unmodeled-layer'));
    element.click();
    const visible = (candidate: HTMLElement) => !candidate.hidden && candidate.getAttribute('aria-hidden') !== 'true' && candidate.style.display !== 'none';
    const layer = await waitFor(() => Array.from(document.querySelectorAll<HTMLElement>('.common-unmodeled-layer')).find((candidate) => visible(candidate) && !before.has(candidate) && candidate.querySelector('.phoenix-date-picker')) ?? Array.from(document.querySelectorAll<HTMLElement>('.common-unmodeled-layer')).find((candidate) => visible(candidate) && candidate.querySelector('.phoenix-date-picker')));
    if (!layer?.querySelector('.phoenix-calendar-month-panel')) return { status: 'fill-failed', message: '未找到 Phoenix 月份面板。' };
    const [targetYear, targetMonth] = target.split('-').map(Number);
    const initialYear = Number.parseInt(layer.querySelector('.phoenix-calendar-month-panel-year-select-content')?.textContent ?? '', 10);
    if (!Number.isFinite(initialYear) || Math.abs(targetYear! - initialYear) > 100) return { status: 'fill-failed', message: '目标年份超出安全导航范围。' };
    const deadline = Date.now() + 8_000;
    for (let attempts = 0; attempts <= 100; attempts++) {
      if (Date.now() >= deadline) return { status: 'fill-failed', message: '年份导航超时。' };
      const panel = layer.querySelector('.phoenix-calendar-month-panel');
      if (!panel) return { status: 'fill-failed' };
      const year = Number.parseInt(panel.querySelector('.phoenix-calendar-month-panel-year-select-content')?.textContent ?? '', 10);
      if (!Number.isFinite(year)) return { status: 'fill-failed' };
      if (year === targetYear) break;
      const selector = year < targetYear! ? '.phoenix-calendar-next-year-btn' : '.phoenix-calendar-prev-year-btn';
      const button = panel.querySelector<HTMLElement>(selector);
      if (!button) return { status: 'fill-failed' };
      button.click();
      const changed = await waitFor(() => {
        const text = layer.querySelector('.phoenix-calendar-month-panel-year-select-content')?.textContent ?? '';
        const nextYear = Number.parseInt(text, 10);
        return Number.isFinite(nextYear) && nextYear !== year ? nextYear : undefined;
      }, Math.min(1_000, deadline - Date.now()));
      if (!changed) return { status: 'fill-failed', message: '年份控件未响应。' };
      if (attempts === 100) return { status: 'fill-failed', message: '目标年份超出安全导航范围。' };
    }
    const panel = layer.querySelector('.phoenix-calendar-month-panel');
    if (!panel) return { status: 'fill-failed' };
    const monthText = `${targetMonth}月`;
    const months = Array.from(panel.querySelectorAll<HTMLElement>('.phoenix-calendar-month-panel-month')).filter((item) => item.textContent?.trim() === monthText);
    if (months.length !== 1) return { status: 'fill-failed', message: '目标月份不是唯一选项。' };
    months[0]!.click();
    const verified = await waitFor(() => this.verifyDate(locator, { value: target, precision: 'month' }).then((valid) => valid ? true : undefined), 1_000);
    return verified ? { status: 'success' } : { status: 'fill-failed', message: '控件显示值与目标月份不一致。' };
  },
  readDate(locator) {
    const value = control(locator) ? displayedValue(control(locator)!) : undefined;
    return Promise.resolve(value ? { value, precision: 'month' as const } : null);
  },
  async verifyDate(locator, expected) {
    const actual = await this.readDate(locator);
    const target = expected.precision === 'day' ? expected.value.slice(0, 7) : expected.value;
    return actual?.value === target;
  },
};
