import { resolveField, resolveGroup, type ElementLocator } from '../locator/runtime-locator';
import { dispatchUserActivation } from '../interactions/user-activation';
import type { FillResult } from './date-picker.types';
import { waitFor } from './date-picker.types';

function checked(element: Element): boolean { return Boolean(element.querySelector('.phoenix-checkbox__realInput--checked')); }
function disabled(element: Element): boolean { return element.classList.contains('phoenix-select--disabled') || Boolean(element.querySelector<HTMLInputElement>('input:disabled')); }

export const PhoenixCurrentCheckboxAdapter = {
  id: 'phoenix-current-checkbox',
  canHandle(locator: ElementLocator, endDateLocator: ElementLocator): boolean {
    const group = resolveGroup(locator, document); const checkbox = resolveField(locator, document); const end = resolveField(endDateLocator, document);
    return Boolean(group && checkbox?.matches('.phoenix-checkbox') && checkbox.textContent?.trim() === '至今' && end?.matches('.phoenix-select') && group.contains(checkbox) && group.contains(end));
  },
  async fillCurrent(locator: ElementLocator, endDateLocator: ElementLocator, isCurrent: boolean): Promise<FillResult> {
    if (!this.canHandle(locator, endDateLocator)) return { status: 'control-not-found', message: '同组“至今”或结束日期无法唯一定位' };
    let checkbox = resolveField(locator, document); if (!(checkbox instanceof HTMLElement)) return { status: 'control-not-found' };
    if (checked(checkbox) !== isCurrent) await dispatchUserActivation(checkbox);
    const stateCorrect = await waitFor(() => { checkbox = resolveField(locator, document); return checkbox && checked(checkbox) === isCurrent ? true : undefined; }, 1_500);
    const endCorrect = await waitFor(() => { const end = resolveField(endDateLocator, document); return end && disabled(end) === isCurrent ? true : undefined; }, 1_500);
    return stateCorrect && endCorrect ? { status: 'success' } : { status: 'fill-failed', message: '“至今”状态或同组结束日期可用状态未同步' };
  },
};
