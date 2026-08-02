export async function dispatchUserActivation(target: HTMLElement): Promise<void> {
  target.focus();
  const options: MouseEventInit = { bubbles: true, cancelable: true, composed: true, button: 0 };
  const Pointer = globalThis.PointerEvent ?? MouseEvent;
  target.dispatchEvent(new Pointer('pointerdown', options));
  target.dispatchEvent(new MouseEvent('mousedown', options));
  target.dispatchEvent(new Pointer('pointerup', options));
  target.dispatchEvent(new MouseEvent('mouseup', options));
  target.click();
  await Promise.resolve();
}

export function isActuallyVisible(element: HTMLElement): boolean {
  if (!element.isConnected || element.hidden) return false;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden' || (style.opacity !== '' && Number(style.opacity) === 0)) return false;
  const rect = element.getBoundingClientRect();
  if (/jsdom/iu.test(navigator.userAgent)) return true;
  return rect.width > 0 && rect.height > 0;
}

export interface PortalSnapshot { element: HTMLElement; visible: boolean }
export function snapshotPortals(selector: string): PortalSnapshot[] {
  return Array.from(document.querySelectorAll<HTMLElement>(selector), (element) => ({ element, visible: isActuallyVisible(element) }));
}

function distance(left: DOMRect, right: DOMRect): number {
  const leftX = left.left + left.width / 2; const leftY = left.top + left.height / 2;
  const rightX = right.left + right.width / 2; const rightY = right.top + right.height / 2;
  return Math.hypot(leftX - rightX, leftY - rightY);
}

export function associatePortal(selector: string, snapshots: PortalSnapshot[], trigger: HTMLElement, requiredSelector: string, placeholder?: string): { portal?: HTMLElement; candidateCount: number; ambiguous: boolean } {
  const previous = new Map(snapshots.map((item) => [item.element, item.visible]));
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((element) => isActuallyVisible(element) && Boolean(element.querySelector(requiredSelector)) && (!previous.has(element) || previous.get(element) === false));
  const ranked = candidates.map((element) => {
    const matchingPlaceholder = placeholder && element.querySelector<HTMLInputElement>('input')?.placeholder === placeholder;
    return { element, score: (matchingPlaceholder ? 1_000_000 : 0) - distance(trigger.getBoundingClientRect(), element.getBoundingClientRect()) };
  }).sort((left, right) => right.score - left.score);
  if (ranked.length === 0) return { candidateCount: 0, ambiguous: false };
  if (ranked.length > 1 && ranked[0]!.score === ranked[1]!.score) return { candidateCount: ranked.length, ambiguous: true };
  return { portal: ranked[0]!.element, candidateCount: ranked.length, ambiguous: false };
}
