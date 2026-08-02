import { normalizeText } from '../../domain/fields/field-normalizer';
import type { FieldMatch } from '../../domain/fields/field.types';
import type { ElementLocator } from '../locator/runtime-locator';
import { resolveField } from '../locator/runtime-locator';

export interface PreviousFieldState { elementId: string; value: string; checked?: boolean; selectedValues?: string[]; locator?: ElementLocator }
export interface FillSummary { succeeded: number; failed: number; skipped: number }

let lastFill: PreviousFieldState[] = [];
const event = (type: string) => new Event(type, { bubbles: true, composed: true });

function findElement(elementId: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-apply-autofill-id]'))
    .find((element) => element.dataset.applyAutofillId === elementId);
}

function nativeSet(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  // Calling the native setter is required for React/Vue controlled fields.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(event('input')); element.dispatchEvent(event('change'));
}

function saveState(element: HTMLElement, id: string, locator?: ElementLocator): PreviousFieldState {
  const located = locator ? { locator } : {};
  if (element instanceof HTMLInputElement) return { elementId: id, value: element.value, checked: element.checked, ...located };
  if (element instanceof HTMLSelectElement) return { elementId: id, value: element.value, selectedValues: Array.from(element.selectedOptions, (o) => o.value), ...located };
  if (element instanceof HTMLTextAreaElement) return { elementId: id, value: element.value, ...located };
  return { elementId: id, value: element.textContent ?? '', ...located };
}

function fillOne(element: HTMLElement, value: FieldMatch['value']): boolean {
  if (element instanceof HTMLInputElement && element.type === 'checkbox') {
    if (typeof value !== 'boolean') return false;
    element.checked = value; element.dispatchEvent(event('input')); element.dispatchEvent(event('change')); return element.checked === value;
  }
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) { nativeSet(element, String(value)); return element.value === String(value); }
  if (element instanceof HTMLSelectElement) {
    const wanted = normalizeText(String(value));
    const option = Array.from(element.options).find((item) => item.value === String(value) || normalizeText(item.text) === wanted);
    if (!option) return false;
    element.value = option.value; element.dispatchEvent(event('input')); element.dispatchEvent(event('change')); return element.value === option.value;
  }
  if (element.isContentEditable) { element.textContent = String(value); element.dispatchEvent(event('input')); return element.textContent === String(value); }
  return false;
}

export function startFillTransaction(): void { lastFill = []; }

export function fillElementValue(elementId: string, value: FieldMatch['value']): boolean {
  const element = findElement(elementId);
  if (!element) return false;
  lastFill.push(saveState(element, elementId));
  const success = fillOne(element, value);
  element.dataset.applyAutofillStatus = success ? 'success' : 'failed';
  return success;
}

export function fillResolvedElement(element: HTMLElement, elementId: string, value: FieldMatch['value'], locator?: ElementLocator): boolean {
  lastFill.push(saveState(element, elementId, locator));
  const success = fillOne(element, value);
  if (element.isConnected) element.dataset.applyAutofillStatus = success ? 'success' : 'failed';
  return success;
}

export function fillMatches(matches: FieldMatch[]): FillSummary {
  startFillTransaction();
  const summary = { succeeded: 0, failed: 0, skipped: 0 };
  for (const match of matches) {
    if (match.riskLevel !== 'normal') { summary.skipped++; continue; }
    const success = fillElementValue(match.elementId, match.value);
    if (success) summary.succeeded++;
    else summary.failed++;
  }
  return summary;
}

export function undoLastFill(): number {
  let restored = 0;
  for (const state of lastFill) {
    const element = (state.locator ? resolveField(state.locator) : undefined) ?? findElement(state.elementId);
    if (!element) continue;
    if (element instanceof HTMLInputElement && state.checked !== undefined) element.checked = state.checked;
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) nativeSet(element, state.value);
    else if (element instanceof HTMLSelectElement) { for (const option of element.options) option.selected = state.selectedValues?.includes(option.value) ?? false; element.dispatchEvent(event('change')); }
    else element.textContent = state.value;
    delete element.dataset.applyAutofillStatus; restored++;
  }
  lastFill = [];
  return restored;
}

export function clearHighlights(): void { for (const element of document.querySelectorAll<HTMLElement>('[data-apply-autofill-status]')) delete element.dataset.applyAutofillStatus; }
