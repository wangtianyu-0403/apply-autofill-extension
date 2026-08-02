import type { FieldDescriptor } from '../../domain/fields/field.types';

const SELECTOR = 'input, select, textarea, [contenteditable="true"]';
const SKIPPED_TYPES = new Set(['password', 'file', 'hidden', 'submit', 'reset', 'button', 'image']);

function textOf(element: Element | null | undefined): string | undefined {
  const text = element?.textContent?.replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 2_000) : undefined;
}

function labelFor(element: Element): string | undefined {
  if (element instanceof HTMLElement && element.id) {
    const escaped = CSS.escape(element.id);
    const explicit = element.ownerDocument.querySelector(`label[for="${escaped}"]`);
    if (explicit) return textOf(explicit);
  }
  return textOf(element.closest('label'));
}

function sectionFor(element: Element): string | undefined {
  const legend = element.closest('fieldset')?.querySelector(':scope > legend');
  if (legend) return textOf(legend);
  const container = element.closest('section, article, form, [role="group"], .form-group, .form-item');
  return textOf(container?.querySelector('h1, h2, h3, h4, [role="heading"], .title, .label'));
}

function roots(root: Document | ShadowRoot): Array<Document | ShadowRoot> {
  const result: Array<Document | ShadowRoot> = [root];
  for (const node of root.querySelectorAll('*')) if (node.shadowRoot) result.push(...roots(node.shadowRoot));
  return result;
}

export function scanDocument(documentRoot: Document = document): FieldDescriptor[] {
  const fields: FieldDescriptor[] = [];
  let index = 0;
  for (const root of roots(documentRoot)) {
    for (const element of root.querySelectorAll(SELECTOR)) {
      if (!(element instanceof HTMLElement)) continue;
      const inputType = element instanceof HTMLInputElement ? element.type.toLowerCase() : element instanceof HTMLSelectElement ? (element.multiple ? 'select-multiple' : 'select-one') : element.tagName.toLowerCase();
      if (SKIPPED_TYPES.has(inputType)) continue;
      const fieldId = `apply-autofill-${index++}`;
      element.dataset.applyAutofillId = fieldId;
      const labelText = labelFor(element);
      const nearbyText = textOf(element.previousElementSibling);
      const sectionTitle = sectionFor(element);
      fields.push({
        fieldId, tagName: element.tagName.toLowerCase(), inputType,
        ...(element.getAttribute('name') ? { name: element.getAttribute('name')! } : {}),
        ...(element.id ? { id: element.id } : {}),
        ...(labelText ? { labelText } : {}),
        ...(element.getAttribute('aria-label') ? { ariaLabel: element.getAttribute('aria-label')! } : {}),
        ...(element.getAttribute('placeholder') ? { placeholder: element.getAttribute('placeholder')! } : {}),
        ...(nearbyText ? { nearbyText } : {}),
        ...(sectionTitle ? { sectionTitle } : {}),
        ...(element instanceof HTMLSelectElement ? { options: Array.from(element.options, (option) => ({ value: option.value, text: option.text })) } : {}),
        required: element.hasAttribute('required'),
        disabled: 'disabled' in element && Boolean(element.disabled),
        readonly: element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.readOnly : false,
      });
    }
  }
  return fields;
}
