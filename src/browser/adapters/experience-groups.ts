import type { FieldDescriptor } from '../../domain/fields/field.types';
import type { DatePrecision } from '../../domain/profile/flexible-date';
import type { RecordKind } from '../../domain/records/page-record-profile';

export type GroupStatus = 'ready' | 'ambiguous-group';
export interface RecordGroupField extends FieldDescriptor { fieldRole: string }
export interface PageRecordGroup {
  adapterId: string;
  groupId: string;
  recordKind: RecordKind;
  datePrecision: DatePrecision;
  fields: RecordGroupField[];
  status: GroupStatus;
  autoFillEligible: boolean;
}

const WORK_ROLES: Record<string, string> = {
  开始时间: 'startDate', 结束时间: 'endDate', 企业名称: 'companyName', 工作性质: 'workNature', 企业性质: 'companyNature', 企业规模: 'companySize', 职位名称: 'positionTitle', 行业类别: 'industry', 职位年薪: 'annualSalary', 所在部门: 'department', 主要工作职责及业绩: 'responsibilitiesAndAchievements', 离职原因: 'leavingReason',
};
const PROJECT_ROLES: Record<string, string> = {
  项目名称: 'projectName', 开始时间: 'startDate', 结束时间: 'endDate', 至今: 'isCurrent', 项目描述: 'projectDescription', 项目中职责: 'responsibilities',
};

function elementFor(field: FieldDescriptor, root: ParentNode): HTMLElement | undefined {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-apply-autofill-id]')).find((element) => element.dataset.applyAutofillId === field.fieldId);
}

function workGroupKey(element: Element): string | undefined {
  for (let current: Element | null = element; current; current = current.parentElement) {
    const match = current.id.match(/_(\d+)$/u);
    if (match) return match[1];
    if (current.matches('.form-cell')) break;
  }
  const repeated = element.closest('[data-record], .work-record');
  if (!repeated) return undefined;
  const peers = Array.from(repeated.parentElement?.querySelectorAll(':scope > [data-record], :scope > .work-record') ?? []);
  return peers.length > 1 ? String(peers.indexOf(repeated) + 1) : undefined;
}

function projectGroupKey(element: Element, root: ParentNode): string | undefined {
  const form = element.closest('.ux-standard-form .form');
  if (!form) return undefined;
  const forms = Array.from(root.querySelectorAll('.ux-standard-form .form'));
  return String(forms.indexOf(form) + 1);
}

function buildGroups(fields: FieldDescriptor[], kind: RecordKind, roles: Record<string, string>, root: ParentNode): PageRecordGroup[] {
  const groups = new Map<string, PageRecordGroup>();
  for (const field of fields) {
    const element = elementFor(field, root);
    const label = field.controlKind === 'phoenix-current-checkbox' ? '至今' : field.labelText ?? '';
    const role = roles[label];
    if (!role) continue;
    if (!element) continue;
    const isWork = kind === 'work';
    const section = isWork ? element.closest('.form-cell') : element.closest('.ux-standard-form');
    const valid = isWork
      ? Boolean(section?.querySelector('.ant-form-item')) && /工作履历/u.test(section?.textContent ?? '') && /添加新的工作履历/u.test(section?.textContent ?? '')
      : Boolean(element.closest('.form-item--phoenix')) && /项目经历/u.test(section?.textContent ?? '');
    if (!valid) continue;
    const key = isWork ? workGroupKey(element) : projectGroupKey(element, root);
    const groupKey = key ?? 'ambiguous';
    const prefix = isWork ? 'ant-work' : 'phoenix-project';
    const group = groups.get(groupKey) ?? {
      adapterId: isWork ? 'ant-day-work-history' : 'phoenix-month-project-history',
      groupId: `${prefix}-${groupKey}`,
      recordKind: kind,
      datePrecision: isWork ? 'day' : 'month',
      fields: [],
      status: key ? 'ready' : 'ambiguous-group',
      autoFillEligible: Boolean(key),
    };
    const annotated: RecordGroupField = { ...field, fieldRole: role, groupId: group.groupId, recordKind: kind, requiredDatePrecision: group.datePrecision };
    group.fields.push(annotated);
    groups.set(groupKey, group);
  }
  return [...groups.values()];
}

export function detectRecordGroups(fields: FieldDescriptor[], root: ParentNode = document): PageRecordGroup[] {
  return [...buildGroups(fields, 'work', WORK_ROLES, root), ...buildGroups(fields, 'project', PROJECT_ROLES, root)];
}
