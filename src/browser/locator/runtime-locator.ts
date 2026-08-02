import type { ControlKind } from '../../domain/fields/field.types';
import type { RecordKind } from '../../domain/records/record.types';
import { findSemanticSection } from '../scanner/semantic-section-resolver';

export interface ElementLocator {
  scanId: string;
  profileId: string;
  recordKind?: RecordKind;
  groupKey?: string;
  fieldRole?: string;
  hints: {
    labelText?: string;
    placeholder?: string;
    controlKind: ControlKind;
    ancestorIdSuffix?: string;
    groupIndex?: number;
    groupLabels?: string[];
  };
}

function workSection(root: ParentNode): HTMLElement | undefined {
  return findSemanticSection(root, { titles: ['工作履历'], recordSelector: '.form-cell-inner', addButtonTexts: ['添加新的工作履历'] })?.root
    ?? Array.from(root.querySelectorAll<HTMLElement>('.form-cell, .form-cell-right')).find((section) => /添加新的工作履历/u.test(section.textContent ?? '') && Boolean(section.querySelector('.ant-form-item')));
}

function suffixMatches(container: Element, suffix: string): boolean {
  const matches = Array.from(container.querySelectorAll<HTMLElement>('[id]')).filter((item) => new RegExp(`_${suffix}$`, 'u').test(item.id));
  return matches.length >= 2;
}

function labelsIn(container: Element): string[] {
  return Array.from(container.querySelectorAll('.ant-form-item-label label, .form-item__title .form-item__text, .form-item__title label'))
    .map((item) => (item.textContent ?? '').replace(/[*：]/gu, '').trim())
    .filter(Boolean);
}

function labelsConfirm(container: Element, expected: string[] | undefined): boolean {
  if (!expected?.length) return false;
  const actual = new Set(labelsIn(container));
  const required = Math.min(2, expected.length);
  return expected.filter((label) => actual.has(label)).length >= required;
}

export function resolveGroup(locator: ElementLocator, documentRoot: ParentNode = document): HTMLElement | undefined {
  if (locator.profileId === 'phoenix-month-project-history') {
    const section = findSemanticSection(documentRoot, { titles: ['项目经历', '项目经验'], recordSelector: '.ux-standard-form .form', addButtonTexts: ['添加项目经历'] });
    return locator.hints.groupIndex === undefined ? undefined : section?.recordContainers[locator.hints.groupIndex];
  }
  if (locator.profileId === 'ant-day-work-history') {
    const section = workSection(documentRoot);
    if (!section) return undefined;
    const suffix = locator.hints.ancestorIdSuffix;
    if (suffix) {
      const containers = Array.from(section.querySelectorAll<HTMLElement>('.form-cell-inner, .work-record')).filter((item) => suffixMatches(item, suffix));
      if (containers.length === 1) return containers[0];
    }
    const index = locator.hints.groupIndex;
    const containers = Array.from(section.querySelectorAll<HTMLElement>('.form-cell-inner, .work-record'));
    const indexed = index !== undefined && containers.length > index ? containers[index] : undefined;
    return indexed && (containers.length === 1 || labelsConfirm(indexed, locator.hints.groupLabels)) ? indexed : undefined;
  }
  return undefined;
}

function itemLabel(item: Element): string {
  return (item.querySelector('.ant-form-item-label label, .form-item__title .form-item__text, .form-item__title label')?.textContent ?? '').replace(/[*：:]/gu, '').trim();
}

function controlFor(item: Element, kind: ControlKind): HTMLElement | undefined {
  if (kind === 'ant-day-picker') return item.querySelector<HTMLElement>('input.ant-calendar-picker-input') ?? undefined;
  if (kind === 'phoenix-month-picker' || kind === 'phoenix-select') return item.querySelector<HTMLElement>('.phoenix-select') ?? undefined;
  if (kind === 'phoenix-current-checkbox') return item.querySelector<HTMLElement>('.phoenix-checkbox') ?? undefined;
  if (kind === 'ant-combobox' || kind === 'ant-cascader') return item.querySelector<HTMLElement>('.ant-select-selection, [role="combobox"]') ?? undefined;
  if (kind === 'native-textarea') return item.querySelector<HTMLElement>('textarea') ?? undefined;
  return item.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea, [contenteditable="true"]') ?? undefined;
}

export function resolveField(locator: ElementLocator, documentRoot: ParentNode = document): HTMLElement | undefined {
  const group = resolveGroup(locator, documentRoot);
  if (!group || !locator.hints.labelText) return undefined;
  if (locator.fieldRole === 'isCurrent') {
    const checkboxes = Array.from(group.querySelectorAll<HTMLElement>('.phoenix-checkbox')).filter((item) => item.textContent?.trim() === locator.hints.labelText);
    return checkboxes.length === 1 ? checkboxes[0] : undefined;
  }
  const items = Array.from(group.querySelectorAll<HTMLElement>('.ant-form-item, .form-item--phoenix')).filter((item) => itemLabel(item) === locator.hints.labelText);
  const controls = items.map((item) => controlFor(item, locator.hints.controlKind)).filter((item): item is HTMLElement => Boolean(item));
  if (controls.length !== 1) return undefined;
  const placeholder = locator.hints.placeholder;
  if (placeholder && controls[0] instanceof HTMLInputElement && controls[0].placeholder !== placeholder) return undefined;
  return controls[0];
}
