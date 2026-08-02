import { convertDatePrecision, type FlexibleDate } from '../../domain/profile/flexible-date';
import type { ProjectExperience, WorkExperience } from '../../domain/profile/profile.schema';
import { createDateFillTrace, type RecordFillTrace } from '../../domain/records/fill-trace';
import type { RecordFieldFillResult } from '../../domain/records/record-fill';
import type { PageRecordGroup, RecordGroupField } from '../adapters/experience-groups';
import { selectDatePickerAdapter } from '../adapters/date-picker.registry';
import { PhoenixCurrentCheckboxAdapter } from '../adapters/phoenix-current-checkbox.adapter';
import { waitForDomStability } from '../interactions/dom-stability';
import { resolveField, resolveGroup } from '../locator/runtime-locator';
import { fillResolvedElement, startFillTransaction } from './fill';

const WORK_ORDER = ['startDate', 'endDate', 'companyName', 'positionTitle', 'department', 'workNature', 'companyNature', 'companySize', 'industry', 'responsibilitiesAndAchievements', 'annualSalary', 'leavingReason'];
const PROJECT_ORDER = ['startDate', 'isCurrent', 'endDate', 'projectName', 'projectDescription', 'responsibilities'];
const CONFIRM_REQUIRED = new Set(['annualSalary', 'leavingReason']);

export interface RecordGroupFillResult {
  results: RecordFieldFillResult[];
  trace: RecordFillTrace;
}

function result(field: RecordGroupField, status: RecordFieldFillResult['status'], message?: string): RecordFieldFillResult {
  return { elementId: field.fieldId, fieldRole: field.fieldRole, status, ...(message ? { message } : {}) };
}

function messageForStatus(status: RecordFieldFillResult['status']): string | undefined {
  const messages: Partial<Record<RecordFieldFillResult['status'], string>> = {
    'group-not-found': '经历区域重渲染后无法唯一定位，请重新扫描。',
    'control-not-found': '经历区域重渲染后字段控件无法唯一定位。',
    'panel-not-opened': '用户激活事件后未出现可见日期面板。',
    'panel-not-associated': '存在多个日期面板，无法安全关联当前字段。',
    'navigation-failed': '日期面板导航失败。',
    'option-not-found': '未找到唯一且可用的目标日期选项。',
    'verification-failed': '控件最终值未通过日期验证。',
  };
  return messages[status];
}

async function settleAndValidate(group: PageRecordGroup): Promise<boolean> {
  await waitForDomStability({ root: document.body });
  return Boolean(resolveGroup(group.groupLocator, document));
}

export async function fillRecordGroup(
  group: PageRecordGroup,
  recordKind: 'work' | 'project',
  record: WorkExperience | ProjectExperience,
  confirmedRiskFields: string[],
): Promise<RecordGroupFillResult> {
  const trace: RecordFillTrace = { groupId: group.groupId, profileId: group.adapterId, startedAt: new Date().toISOString(), dateTraces: [] };
  if (group.recordKind !== recordKind || group.status !== 'ready') {
    return { results: group.fields.map((field) => result(field, 'skipped', '记录类型或分组状态不匹配。')), trace };
  }

  startFillTransaction();
  const values = record as unknown as Record<string, unknown>;
  const order = recordKind === 'work' ? WORK_ORDER : PROJECT_ORDER;
  const byRole = new Map(group.fields.map((field) => [field.fieldRole, field]));
  const results: RecordFieldFillResult[] = [];

  for (const role of order) {
    const field = byRole.get(role);
    if (!field) continue;
    if (!resolveGroup(group.groupLocator, document)) {
      results.push(result(field, 'group-not-found', messageForStatus('group-not-found')));
      break;
    }
    if (field.status === 'unsupported-control') {
      results.push(result(field, 'unsupported-control', field.unsupportedReason));
      continue;
    }
    if (CONFIRM_REQUIRED.has(role) && !confirmedRiskFields.includes(role)) {
      results.push(result(field, 'skipped', '该字段需要用户单独确认。'));
      continue;
    }
    if (role === 'endDate' && values.isCurrent === true) {
      results.push(result(field, 'skipped', '已选择至今，不填写结束日期。'));
      continue;
    }
    const value = values[role];
    if (value === undefined || value === '') {
      results.push(result(field, 'skipped', '本地资料未提供该字段。'));
      continue;
    }

    const element = resolveField(field.locator, document);
    if (!element) {
      results.push(result(field, 'control-not-found', messageForStatus('control-not-found')));
      continue;
    }

    if (role === 'startDate' || role === 'endDate') {
      const conversion = convertDatePrecision(value as FlexibleDate, group.datePrecision);
      const dateTrace = createDateFillTrace(group.groupId, role, conversion.status === 'ready' ? conversion.value.value : (value as FlexibleDate).value);
      trace.dateTraces.push(dateTrace);
      if (conversion.status === 'needs-date-day') {
        dateTrace.finalStatus = 'needs-date-day';
        results.push(result(field, 'needs-date-day', '页面要求精确到日，本地资料只有年月。'));
        continue;
      }
      const adapter = selectDatePickerAdapter(element, field, group.adapterId);
      if (!adapter) {
        results.push(result(field, 'unsupported-control', '当前日期控件没有可安全使用的 Adapter。'));
        continue;
      }
      const filled = await adapter.fillDate(field.locator, conversion.value, dateTrace);
      results.push(result(field, filled.status, filled.message ?? messageForStatus(filled.status)));
      if (!(await settleAndValidate(group))) break;
      continue;
    }

    if (role === 'isCurrent') {
      const endField = byRole.get('endDate');
      if (!endField) {
        results.push(result(field, 'unsupported-control', '同组结束日期不存在。'));
        continue;
      }
      const filled = await PhoenixCurrentCheckboxAdapter.fillCurrent(field.locator, endField.locator, Boolean(value));
      results.push(result(field, filled.status, filled.message ?? messageForStatus(filled.status)));
      if (!(await settleAndValidate(group))) break;
      continue;
    }

    if (typeof value !== 'string') {
      results.push(result(field, 'fill-failed', '字段值类型不受支持。'));
      continue;
    }
    const success = fillResolvedElement(element, field.fieldId, value, field.locator);
    results.push(result(field, success ? 'success' : 'fill-failed', success ? undefined : '控件没有接受输入值。'));
    if (!(await settleAndValidate(group))) break;
  }

  return { results, trace };
}
