import type { FieldDescriptor } from '../../domain/fields/field.types';
import type { DatePrecision } from '../../domain/profile/flexible-date';
import type { RecordKind } from '../../domain/records/record.types';
import type { ElementLocator } from '../locator/runtime-locator';
import { findSemanticSection } from '../scanner/semantic-section-resolver';

export type GroupStatus = 'ready' | 'ambiguous-group';
export interface RecordGroupField extends FieldDescriptor { fieldRole: string; locator: ElementLocator }
export interface PageRecordGroup {
  adapterId: string;
  groupId: string;
  recordKind: RecordKind;
  datePrecision: DatePrecision;
  groupLocator: ElementLocator;
  fields: RecordGroupField[];
  status: GroupStatus;
  autoFillEligible: boolean;
  reasons: string[];
}

const WORK_ROLES: Record<string, string> = { 开始时间: 'startDate', 结束时间: 'endDate', 企业名称: 'companyName', 工作性质: 'workNature', 企业性质: 'companyNature', 企业规模: 'companySize', 职位名称: 'positionTitle', 行业类别: 'industry', 职位年薪: 'annualSalary', 所在部门: 'department', 主要工作职责及业绩: 'responsibilitiesAndAchievements', 离职原因: 'leavingReason' };
const PROJECT_ROLES: Record<string, string> = { 项目名称: 'projectName', 开始时间: 'startDate', 结束时间: 'endDate', 至今: 'isCurrent', 项目描述: 'projectDescription', 项目中职责: 'responsibilities' };

function elementFor(field: FieldDescriptor, root: ParentNode): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-apply-autofill-id]')).find((element) => element.dataset.applyAutofillId === field.fieldId);
}

function ancestorSuffix(element: Element): string | undefined {
  for (let current: Element | null = element; current; current = current.parentElement) {
    const match = current.id.match(/_(\d+)$/u);
    if (match) return match[1];
    if (current.matches('.form-cell, .form-cell-right')) break;
  }
  return undefined;
}

function locatorFor(scanId: string, profileId: string, recordKind: RecordKind, groupKey: string, groupIndex: number, field?: FieldDescriptor, fieldRole?: string): ElementLocator {
  const hints: ElementLocator['hints'] = { controlKind: field?.controlKind ?? 'native-input', groupIndex };
  if (field?.labelText) hints.labelText = fieldRole === 'isCurrent' ? '至今' : field.labelText;
  if (field?.placeholder) hints.placeholder = field.placeholder;
  if (recordKind === 'work' && groupKey !== 'ambiguous') hints.ancestorIdSuffix = groupKey;
  return { scanId, profileId, recordKind, groupKey, ...(fieldRole ? { fieldRole } : {}), hints };
}

function createGroup(scanId: string, profileId: string, kind: RecordKind, key: string, index: number): PageRecordGroup {
  const ready = key !== 'ambiguous';
  return { adapterId: profileId, groupId: `${kind === 'work' ? 'ant-work' : 'phoenix-project'}-${key}`, recordKind: kind, datePrecision: kind === 'work' ? 'day' : 'month', groupLocator: locatorFor(scanId, profileId, kind, key, index), fields: [], status: ready ? 'ready' : 'ambiguous-group', autoFillEligible: ready, reasons: ready ? ['语义 Section 已确认', kind === 'work' ? `记录索引后缀 ${key}` : `Section 内记录位置 ${index + 1}`] : ['无法唯一确认经历记录容器'] };
}

function workGroups(fields: FieldDescriptor[], root: ParentNode, scanId: string): PageRecordGroup[] {
  const section = findSemanticSection(root, { titles: ['工作履历'], recordSelector: '.form-cell-inner', addButtonTexts: ['添加新的工作履历'] })?.root
    ?? Array.from(root.querySelectorAll<HTMLElement>('.form-cell, .form-cell-right')).find((item) => /添加新的工作履历/u.test(item.textContent ?? '') && Boolean(item.querySelector('.ant-form-item')));
  if (!section) return [];
  const groups = new Map<string, PageRecordGroup>();
  for (const field of fields) {
    const role = WORK_ROLES[field.labelText ?? ''];
    const element = elementFor(field, root);
    if (!role || !element || !section.contains(element)) continue;
    const key = ancestorSuffix(element) ?? 'ambiguous';
    const container = element.closest<HTMLElement>('.form-cell-inner, .work-record');
    const containers = Array.from(section.querySelectorAll<HTMLElement>('.form-cell-inner, .work-record'));
    const index = container ? Math.max(0, containers.indexOf(container)) : 0;
    const group = groups.get(key) ?? createGroup(scanId, 'ant-day-work-history', 'work', key, index);
    const locator = locatorFor(scanId, group.adapterId, 'work', key, index, field, role);
    group.fields.push({ ...field, fieldRole: role, groupId: group.groupId, recordKind: 'work', requiredDatePrecision: 'day', locator });
    groups.set(key, group);
  }
  return [...groups.values()];
}

function projectGroups(fields: FieldDescriptor[], root: ParentNode, scanId: string): PageRecordGroup[] {
  const section = findSemanticSection(root, { titles: ['项目经历', '项目经验'], recordSelector: '.ux-standard-form .form', addButtonTexts: ['添加项目经历'] });
  if (!section) return [];
  return section.recordContainers.map((container, index) => {
    const key = String(index);
    const group = createGroup(scanId, 'phoenix-month-project-history', 'project', key, index);
    for (const field of fields) {
      const element = elementFor(field, root);
      const label = field.controlKind === 'phoenix-current-checkbox' ? '至今' : field.labelText ?? '';
      const role = PROJECT_ROLES[label];
      if (!role || !element || element.closest('.form') !== container) continue;
      const locator = locatorFor(scanId, group.adapterId, 'project', key, index, field, role);
      group.fields.push({ ...field, fieldRole: role, groupId: group.groupId, recordKind: 'project', requiredDatePrecision: 'month', locator });
    }
    return group;
  });
}

export function detectRecordGroups(fields: FieldDescriptor[], root: ParentNode = document, scanId = crypto.randomUUID()): PageRecordGroup[] {
  const groups = [...workGroups(fields, root, scanId), ...projectGroups(fields, root, scanId)].filter((group) => group.fields.length > 0);
  for (const group of groups) group.groupLocator.hints.groupLabels = group.fields.map((field) => field.labelText).filter((label): label is string => Boolean(label));
  return groups;
}
