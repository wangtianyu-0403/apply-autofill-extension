import type { FieldDescriptor } from '../../domain/fields/field.types';
import { normalizeText } from '../../domain/fields/field-normalizer';
import type { ControlKind } from '../../domain/fields/field.types';
import { resolveFieldContext } from './field-context-resolver';
import { detectRecordGroups } from '../adapters/experience-groups';

const SELECTOR = 'input, select, textarea, [contenteditable="true"], [role="combobox"], [aria-haspopup="listbox"], [aria-haspopup="true"], .ant-select-selection, .phoenix-select';
const SKIPPED_TYPES = new Set(['password', 'file', 'hidden', 'submit', 'reset', 'button', 'image', 'radio']);
const UNSUPPORTED_REASONS: Partial<Record<ControlKind, string>> = {
  'ant-cascader': '已识别为级联地址选择器，当前缺少该控件的选项结构适配。',
  'phoenix-select': '已识别为 Phoenix 自定义下拉框，当前版本暂不支持安全选择。',
  'ant-combobox': '已识别为 Ant Design 自定义下拉框，当前版本暂不支持安全选择。',
  'custom-combobox': '已识别为自定义下拉框，当前版本暂不支持安全选择。',
};

function logicalControl(element: Element): Element | undefined {
  const phoenixSelect = element.closest('.phoenix-select');
  if (phoenixSelect) return phoenixSelect;
  const antSelect = element.closest('.ant-select');
  if (antSelect) return antSelect.querySelector('.ant-select-selection, [role="combobox"]') ?? undefined;
  if (element.matches('[aria-haspopup="true"]') && !element.closest('.ant-select, .phoenix-select')) return undefined;
  return element;
}

function controlKind(element: Element, labelText?: string): ControlKind {
  const normalizedLabel = normalizeText(labelText ?? '');
  if (element.matches('.phoenix-select') && /开始时间|结束时间/u.test(normalizedLabel) && element.closest('.form-item--phoenix')) return 'phoenix-month-picker';
  if (element.matches('.phoenix-select')) return 'phoenix-select';
  if (element.matches('.ant-select-selection, [role="combobox"]') && element.closest('.ant-select')) {
    const context = normalizeText(`${labelText ?? ''} ${element.parentElement?.className ?? ''}`);
    return /地址|住址|address|cascader/.test(context) ? 'ant-cascader' : 'ant-combobox';
  }
  if (element.matches('[role="combobox"], [aria-haspopup="listbox"], [aria-haspopup="true"]')) return 'custom-combobox';
  if (element instanceof HTMLInputElement && element.closest('.ant-calendar-picker') && element.classList.contains('ant-calendar-picker-input')) return 'ant-day-picker';
  if (element instanceof HTMLInputElement && element.type === 'checkbox' && element.closest('.phoenix-checkbox') && /至今/u.test(element.closest('.phoenix-checkbox')?.textContent ?? '')) return 'phoenix-current-checkbox';
  if (element instanceof HTMLInputElement && element.classList.contains('ant-input')) return 'ant-input';
  if (element instanceof HTMLInputElement && element.closest('.phoenix-input')) return 'phoenix-input';
  if (element instanceof HTMLSelectElement) return 'native-select';
  if (element instanceof HTMLTextAreaElement) return 'native-textarea';
  if (element instanceof HTMLInputElement) return 'native-input';
  return 'contenteditable';
}

function inputType(element: HTMLElement): string {
  if (element instanceof HTMLInputElement) return element.type.toLowerCase();
  if (element instanceof HTMLSelectElement) return element.multiple ? 'select-multiple' : 'select-one';
  return element.tagName.toLowerCase();
}

function createDescriptor(element: HTMLElement, fieldId: string): FieldDescriptor {
  const context = resolveFieldContext(element);
  const kind = controlKind(element, context.text);
  const unsupportedReason = UNSUPPORTED_REASONS[kind];
  const descriptor: FieldDescriptor = {
    fieldId,
    tagName: element.tagName.toLowerCase(),
    inputType: inputType(element),
    required: element.hasAttribute('required'),
    disabled: 'disabled' in element && Boolean(element.disabled),
    readonly: element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
      ? element.readOnly
      : false,
    controlKind: kind,
    status: unsupportedReason ? 'unsupported-control' : 'candidate',
  };
  const name = element.getAttribute('name');
  const ariaLabel = element.getAttribute('aria-label');
  const placeholder = element.getAttribute('placeholder');
  if (name) descriptor.name = name;
  if (element.id) descriptor.id = element.id;
  if (context.text) descriptor.labelText = context.text;
  if (context.source) descriptor.labelSource = context.source;
  if (ariaLabel) descriptor.ariaLabel = ariaLabel;
  if (placeholder) descriptor.placeholder = placeholder;
  if (context.nearbyText) descriptor.nearbyText = context.nearbyText;
  if (context.sectionTitle) descriptor.sectionTitle = context.sectionTitle;
  if (element instanceof HTMLSelectElement) {
    descriptor.options = Array.from(element.options, (option) => ({ value: option.value, text: option.text }));
  }
  if (unsupportedReason) descriptor.unsupportedReason = unsupportedReason;
  return descriptor;
}

export function scanDocument(documentRoot: Document = document): FieldDescriptor[] {
  const fields: FieldDescriptor[] = [];
  const seen = new Set<Element>();
  let index = 0;
  for (const candidate of documentRoot.querySelectorAll(SELECTOR)) {
    const element = logicalControl(candidate);
    if (!(element instanceof HTMLElement) || seen.has(element)) continue;
    seen.add(element);
    if (SKIPPED_TYPES.has(inputType(element))) continue;
    const fieldId = `apply-autofill-${index++}`;
    element.dataset.applyAutofillId = fieldId;
    fields.push(createDescriptor(element, fieldId));
  }
  const annotations = new Map(detectRecordGroups(fields, documentRoot).flatMap((group) => group.fields.map((field) => [field.fieldId, field])));
  return fields.map((field) => annotations.get(field.fieldId) ?? field);
}
