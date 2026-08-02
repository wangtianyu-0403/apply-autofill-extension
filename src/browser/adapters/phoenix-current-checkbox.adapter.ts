import type { ElementLocator, FillResult } from './date-picker.types';

function checked(element: Element): boolean { return Boolean(element.querySelector('.phoenix-checkbox__realInput--checked')); }
function disabled(element: Element): boolean { return element.classList.contains('phoenix-select--disabled') || Boolean(element.querySelector<HTMLInputElement>('input:disabled')); }

export const PhoenixCurrentCheckboxAdapter = {
  id: 'phoenix-current-checkbox',
  canHandle(locator: ElementLocator): boolean {
    return Boolean(locator.groupElement && locator.endDateElement && locator.element.matches('.phoenix-checkbox') && locator.element.textContent?.trim() === '至今' && locator.groupElement.contains(locator.element) && locator.groupElement.contains(locator.endDateElement));
  },
  fillCurrent(locator: ElementLocator, isCurrent: boolean): Promise<FillResult> {
    if (!this.canHandle(locator) || !locator.endDateElement) return Promise.resolve({ status: 'unsupported-control' });
    if (checked(locator.element) !== isCurrent && locator.element instanceof HTMLElement) locator.element.click();
    const stateCorrect = checked(locator.element) === isCurrent;
    const endCorrect = isCurrent ? disabled(locator.endDateElement) : !disabled(locator.endDateElement);
    return Promise.resolve(stateCorrect && endCorrect ? { status: 'success' } : { status: 'fill-failed', message: '“至今”状态或结束时间可用状态未同步。' });
  },
};
