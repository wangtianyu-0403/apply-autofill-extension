import type { LabelSource } from '../../domain/fields/field.types';

const EXCLUDED_TEXT = '.form-item__error, .form-item__required, .ant-form-explain, .ant-form-item-extra, [role="alert"], svg, icon, i';
const GENERIC_PLACEHOLDERS = new Set(['请输入', '请选择', 'please enter', 'please select']);

interface ResolvedLabel {
  text?: string;
  source?: LabelSource;
}

export interface FieldContext extends ResolvedLabel {
  nearbyText?: string;
  sectionTitle?: string;
}

function cleanText(element: Element | null | undefined): string | undefined {
  if (!element) return undefined;
  const clone = element.cloneNode(true) as Element;
  for (const excluded of clone.querySelectorAll(EXCLUDED_TEXT)) excluded.remove();
  const text = clone.textContent?.replace(/\s+/g, ' ').replace(/[：:*＊]+$/g, '').trim();
  return text ? text.slice(0, 2_000) : undefined;
}

function firstText(elements: Iterable<Element>): string | undefined {
  for (const element of elements) {
    const text = cleanText(element);
    if (text) return text;
  }
  return undefined;
}

function explicitLabels(element: Element): ResolvedLabel {
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
    const text = firstText(element.labels ?? []);
    if (text) return { text, source: 'element-labels' };
  }
  if (element.id) {
    const label = Array.from(element.ownerDocument.querySelectorAll('label[for]')).find(
      (candidate) => candidate.getAttribute('for') === element.id,
    );
    const text = cleanText(label);
    if (text) return { text, source: 'label-for' };
  }
  const ancestorText = cleanText(element.closest('label'));
  return ancestorText ? { text: ancestorText, source: 'ancestor-label' } : {};
}

function ariaLabel(element: Element): ResolvedLabel {
  const direct = element.getAttribute('aria-label')?.trim();
  if (direct) return { text: direct, source: 'aria-label' };
  const ids = element.getAttribute('aria-labelledby')?.split(/\s+/).filter(Boolean) ?? [];
  const text = ids.map((id) => cleanText(element.ownerDocument.getElementById(id))).filter(Boolean).join(' ').trim();
  return text ? { text, source: 'aria-labelledby' } : {};
}

function frameworkLabel(element: Element): ResolvedLabel {
  const antItem = element.closest('.ant-form-item');
  if (antItem) {
    const text = cleanText(antItem.querySelector('.ant-form-item-label label'))
      ?? cleanText(antItem.querySelector('.ant-form-item-label'));
    if (text) return { text, source: 'ant-form-item' };
  }
  const phoenixItem = element.closest('.form-item--phoenix, .form-item');
  if (phoenixItem) {
    const text = cleanText(phoenixItem.querySelector('.form-item__title .form-item__text'))
      ?? cleanText(phoenixItem.querySelector('.form-item__title label'));
    if (text) return { text, source: 'phoenix-form-item' };
  }
  return {};
}

function ancestorSiblingLabel(element: Element): ResolvedLabel {
  let current: Element | null = element;
  while (current && !current.matches('form, fieldset, .ant-form-item, .form-item')) {
    let sibling = current.previousElementSibling;
    while (sibling) {
      if (!sibling.matches(EXCLUDED_TEXT)) {
        const text = cleanText(sibling);
        if (text) return { text, source: 'ancestor-sibling' };
      }
      sibling = sibling.previousElementSibling;
    }
    current = current.parentElement;
  }
  return {};
}

function tableLabel(element: Element): ResolvedLabel {
  const row = element.closest('tr');
  if (!row) return {};
  const cells = Array.from(row.children);
  const ownCell = element.closest('td, th');
  const ownIndex = ownCell ? cells.indexOf(ownCell) : -1;
  const text = firstText(cells.slice(0, Math.max(0, ownIndex)));
  return text ? { text, source: 'table-row' } : {};
}

function placeholderLabel(element: Element): ResolvedLabel {
  const raw = element.getAttribute('placeholder')?.replace(/\s+/g, ' ').trim();
  if (!raw || GENERIC_PLACEHOLDERS.has(raw.toLowerCase())) return {};
  const cleaned = raw.replace(/^(请输入|请选择|please enter|please select)\s*/i, '').trim();
  return cleaned ? { text: cleaned, source: 'placeholder' } : {};
}

function sectionTitle(element: Element): string | undefined {
  const legend = element.closest('fieldset')?.querySelector(':scope > legend');
  if (legend) return cleanText(legend);
  const formItem = element.closest('.ant-form-item, .form-item');
  const container = formItem?.parentElement?.closest('section, article, form, [role="group"]')
    ?? element.closest('section, article, form, [role="group"]');
  return cleanText(container?.querySelector('h1, h2, h3, h4, [role="heading"], .section-title'));
}

export function resolveFieldContext(element: Element): FieldContext {
  const resolved = [explicitLabels(element), ariaLabel(element), frameworkLabel(element), ancestorSiblingLabel(element), tableLabel(element), placeholderLabel(element)]
    .find((candidate) => candidate.text) ?? {};
  const nearbyText = cleanText(element.previousElementSibling);
  const section = sectionTitle(element);
  return {
    ...(resolved.text ? { text: resolved.text } : {}),
    ...(resolved.source ? { source: resolved.source } : {}),
    ...(nearbyText && nearbyText !== resolved.text ? { nearbyText } : {}),
    ...(section ? { sectionTitle: section } : {}),
  };
}
