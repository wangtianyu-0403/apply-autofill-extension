import type { DatePrecision } from '../profile/flexible-date';

export type RecordKind = 'work' | 'project';

export interface PageRecordProfile {
  adapterId: string;
  recordKind: RecordKind;
  datePrecision: DatePrecision;
  supportedFields: string[];
  canHandle(root: ParentNode): boolean;
}

const workFields = ['startDate', 'endDate', 'companyName', 'workNature', 'companyNature', 'companySize', 'positionTitle', 'industry', 'annualSalary', 'department', 'responsibilitiesAndAchievements', 'leavingReason'];
const projectFields = ['projectName', 'startDate', 'endDate', 'isCurrent', 'projectDescription', 'responsibilities'];

export const enterprise1AntWorkProfile: PageRecordProfile = {
  adapterId: 'ant-day-work-history',
  recordKind: 'work',
  datePrecision: 'day',
  supportedFields: workFields,
  canHandle: (root) => Array.from(root.querySelectorAll('.form-cell')).some((section) => /工作履历/u.test(section.textContent ?? '') && Boolean(section.querySelector('.ant-form-item, .ant-calendar-picker')) && /添加新的工作履历/u.test(section.textContent ?? '')),
};

export const enterprise2PhoenixProjectProfile: PageRecordProfile = {
  adapterId: 'phoenix-month-project-history',
  recordKind: 'project',
  datePrecision: 'month',
  supportedFields: projectFields,
  canHandle: (root) => Array.from(root.querySelectorAll('.ux-standard-form')).some((section) => /项目经历/u.test(section.textContent ?? '') && Boolean(section.querySelector('.form .form-item--phoenix'))),
};

export const PAGE_RECORD_PROFILES = [enterprise1AntWorkProfile, enterprise2PhoenixProjectProfile];
