import type { DatePrecision } from '../../domain/profile/flexible-date';
import type { RecordKind } from '../../domain/records/record.types';
import { findSemanticSection } from '../scanner/semantic-section-resolver';

export interface PageRecordProfile {
  adapterId: string;
  recordKind: RecordKind;
  datePrecision: DatePrecision;
  supportedFields: string[];
  canHandle(root: ParentNode): boolean;
  detect(root: ParentNode): { confidence: number; reasons: string[] } | undefined;
}

const workFields = ['startDate', 'endDate', 'companyName', 'workNature', 'companyNature', 'companySize', 'positionTitle', 'industry', 'annualSalary', 'department', 'responsibilitiesAndAchievements', 'leavingReason'];
const projectFields = ['projectName', 'startDate', 'endDate', 'isCurrent', 'projectDescription', 'responsibilities'];

export const enterprise1AntWorkProfile: PageRecordProfile = {
  adapterId: 'ant-day-work-history',
  recordKind: 'work',
  datePrecision: 'day',
  supportedFields: workFields,
  canHandle: (root) => Boolean(findSemanticSection(root, { titles: ['工作履历'], recordSelector: '.form-cell-inner', addButtonTexts: ['添加新的工作履历'] }))
    || Array.from(root.querySelectorAll('.form-cell, .form-cell-right')).some((section) => Boolean(section.querySelector('.ant-form-item, .ant-calendar-picker')) && /添加新的工作履历/u.test(section.textContent ?? '')),
  detect(root) { return this.canHandle(root) ? { confidence: 0.96, reasons: ['工作履历语义区域', 'Ant 表单项', '新增工作履历操作'] } : undefined; },
};

export const enterprise2PhoenixProjectProfile: PageRecordProfile = {
  adapterId: 'phoenix-month-project-history',
  recordKind: 'project',
  datePrecision: 'month',
  supportedFields: projectFields,
  canHandle: (root) => Boolean(findSemanticSection(root, { titles: ['项目经历', '项目经验'], recordSelector: '.ux-standard-form .form', addButtonTexts: ['添加项目经历'] })),
  detect(root) { return this.canHandle(root) ? { confidence: 0.97, reasons: ['项目经历语义区域', '独立 Phoenix 表单记录', '稳定字段标签'] } : undefined; },
};

export const PAGE_RECORD_PROFILES = [enterprise1AntWorkProfile, enterprise2PhoenixProjectProfile];
