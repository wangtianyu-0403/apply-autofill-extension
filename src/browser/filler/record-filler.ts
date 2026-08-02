import { convertDatePrecision, type FlexibleDate } from '../../domain/profile/flexible-date';
import type { ProjectExperience, WorkExperience } from '../../domain/profile/profile.schema';
import type { RecordFieldFillResult } from '../../domain/records/record-fill';
import type { PageRecordGroup, RecordGroupField } from '../adapters/experience-groups';
import { selectDatePickerAdapter } from '../adapters/date-picker.registry';
import { PhoenixCurrentCheckboxAdapter } from '../adapters/phoenix-current-checkbox.adapter';
import { fillElementValue, startFillTransaction } from './fill';

const WORK_ORDER = ['companyName', 'workNature', 'companyNature', 'companySize', 'positionTitle', 'industry', 'annualSalary', 'department', 'responsibilitiesAndAchievements', 'leavingReason', 'startDate', 'endDate'];
const PROJECT_ORDER = ['projectName', 'projectDescription', 'responsibilities', 'startDate', 'isCurrent', 'endDate'];
const CONFIRM_REQUIRED = new Set(['annualSalary', 'leavingReason']);

function findElement(field: RecordGroupField): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-apply-autofill-id]')).find((element) => element.dataset.applyAutofillId === field.fieldId);
}

function result(field: RecordGroupField, status: RecordFieldFillResult['status'], message?: string): RecordFieldFillResult {
  return { elementId: field.fieldId, fieldRole: field.fieldRole, status, ...(message ? { message } : {}) };
}

export async function fillRecordGroup(group: PageRecordGroup, recordKind: 'work' | 'project', record: WorkExperience | ProjectExperience, confirmedRiskFields: string[]): Promise<RecordFieldFillResult[]> {
  if (group.recordKind !== recordKind || group.status !== 'ready') return group.fields.map((field) => result(field, 'skipped', '记录类型或分组状态不匹配。'));
  startFillTransaction();
  const values = record as unknown as Record<string, unknown>;
  const order = recordKind === 'work' ? WORK_ORDER : PROJECT_ORDER;
  const byRole = new Map(group.fields.map((field) => [field.fieldRole, field]));
  const results: RecordFieldFillResult[] = [];
  for (const role of order) {
    const field = byRole.get(role);
    if (!field) continue;
    if (field.status === 'unsupported-control') { results.push(result(field, 'unsupported-control', field.unsupportedReason)); continue; }
    if (CONFIRM_REQUIRED.has(role) && !confirmedRiskFields.includes(role)) { results.push(result(field, 'skipped', '该字段需要用户单独确认。')); continue; }
    if (role === 'endDate' && values.isCurrent === true) { results.push(result(field, 'skipped', '已选择至今，不填写结束日期。')); continue; }
    const value = values[role];
    if (value === undefined || value === '') { results.push(result(field, 'skipped')); continue; }
    const element = findElement(field);
    if (!element) { results.push(result(field, 'fill-failed', '页面控件已失效，请重新扫描。')); continue; }
    if (role === 'startDate' || role === 'endDate') {
      const conversion = convertDatePrecision(value as FlexibleDate, group.datePrecision);
      if (conversion.status === 'needs-date-day') { results.push(result(field, 'needs-date-day', '页面要求精确到日，请在资料中补充具体日期。')); continue; }
      const adapter = selectDatePickerAdapter(element, field, group.adapterId);
      if (!adapter) { results.push(result(field, 'unsupported-control')); continue; }
      const filled = await adapter.fillDate({ element }, conversion.value);
      results.push(result(field, filled.status, filled.message));
      continue;
    }
    if (role === 'isCurrent') {
      const wrapper = element.closest<HTMLElement>('.phoenix-checkbox') ?? element;
      const groupElement = element.closest<HTMLElement>('.form');
      const endField = byRole.get('endDate');
      const endDateElement = endField ? findElement(endField) : undefined;
      if (!groupElement || !endDateElement) { results.push(result(field, 'unsupported-control')); continue; }
      const filled = await PhoenixCurrentCheckboxAdapter.fillCurrent({ element: wrapper, groupElement, endDateElement }, Boolean(value));
      results.push(result(field, filled.status, filled.message));
      continue;
    }
    if (typeof value !== 'string') { results.push(result(field, 'fill-failed', '字段值类型不受支持。')); continue; }
    results.push(result(field, fillElementValue(field.fieldId, value) ? 'success' : 'fill-failed'));
  }
  return results;
}
