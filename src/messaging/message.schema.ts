import { z } from 'zod';
import { projectExperienceSchema, workExperienceSchema } from '../domain/profile/profile.schema';

const requestId = z.string().uuid();
const controlKind = z.enum(['native-input', 'ant-input', 'phoenix-input', 'native-select', 'native-textarea', 'contenteditable', 'ant-combobox', 'ant-cascader', 'phoenix-select', 'ant-day-picker', 'phoenix-month-picker', 'phoenix-current-checkbox', 'custom-combobox']);
const elementLocator = z.object({
  scanId: z.string().max(200),
  profileId: z.string().max(100),
  recordKind: z.enum(['work', 'project']).optional(),
  groupKey: z.string().max(200).optional(),
  fieldRole: z.string().max(100).optional(),
  hints: z.object({
    labelText: z.string().max(2_000).optional(),
    placeholder: z.string().max(2_000).optional(),
    controlKind,
    ancestorIdSuffix: z.string().max(100).optional(),
    groupIndex: z.number().int().min(0).max(500).optional(),
    groupLabels: z.array(z.string().max(2_000)).max(100).optional(),
  }).strict(),
}).strict();
const fieldDescriptor = z.object({
  fieldId: z.string().max(200), tagName: z.string().max(30), inputType: z.string().max(30).optional(),
  name: z.string().max(500).optional(), id: z.string().max(500).optional(), labelText: z.string().max(2_000).optional(),
  ariaLabel: z.string().max(2_000).optional(), placeholder: z.string().max(2_000).optional(), nearbyText: z.string().max(2_000).optional(),
  sectionTitle: z.string().max(2_000).optional(), options: z.array(z.object({ value: z.string().max(2_000), text: z.string().max(2_000) })).max(500).optional(),
  required: z.boolean(), disabled: z.boolean(), readonly: z.boolean(),
  controlKind: controlKind.optional(),
  status: z.enum(['candidate', 'unsupported-control']).optional(),
  labelSource: z.enum(['element-labels', 'label-for', 'ancestor-label', 'aria-label', 'aria-labelledby', 'ant-form-item', 'phoenix-form-item', 'ancestor-sibling', 'table-row', 'placeholder']).optional(),
  unsupportedReason: z.string().max(2_000).optional(),
  groupId: z.string().max(200).optional(), recordKind: z.enum(['work', 'project']).optional(), fieldRole: z.string().max(100).optional(), requiredDatePrecision: z.enum(['month', 'day']).optional(),
  locator: elementLocator.optional(),
}).strict();
const pageRecordGroup = z.object({
  adapterId: z.string().max(100),
  groupId: z.string().max(200),
  recordKind: z.enum(['work', 'project']),
  datePrecision: z.enum(['month', 'day']),
  groupLocator: elementLocator,
  fields: z.array(fieldDescriptor.extend({ fieldRole: z.string().max(100), locator: elementLocator })).max(100),
  status: z.enum(['ready', 'ambiguous-group']),
  autoFillEligible: z.boolean(),
  reasons: z.array(z.string().max(1_000)).max(20),
}).strict();
const fieldMatch = z.object({
  elementId: z.string().max(200), profileField: z.string().max(200),
  value: z.union([z.string().max(50_000), z.boolean(), z.array(z.string().max(10_000)).max(200)]),
  confidence: z.number().min(0).max(1), reasons: z.array(z.string().max(1_000)).max(20),
  riskLevel: z.enum(['normal', 'sensitive', 'blocked']),
}).strict();

export const extensionMessageSchema = z.union([
  z.object({ type: z.literal('SCAN_PAGE'), requestId }).strict(),
  z.object({ type: z.literal('MATCH_FIELDS'), requestId, fields: z.array(fieldDescriptor).max(1_000) }).strict(),
  z.object({ type: z.literal('FILL_FIELDS'), requestId, matches: z.array(fieldMatch).max(1_000) }).strict(),
  z.object({ type: z.literal('FILL_RECORD_GROUP'), requestId, group: pageRecordGroup.extend({ recordKind: z.literal('work') }), recordKind: z.literal('work'), record: workExperienceSchema, confirmedRiskFields: z.array(z.enum(['annualSalary', 'leavingReason'])).max(2) }).strict(),
  z.object({ type: z.literal('FILL_RECORD_GROUP'), requestId, group: pageRecordGroup.extend({ recordKind: z.literal('project') }), recordKind: z.literal('project'), record: projectExperienceSchema, confirmedRiskFields: z.array(z.enum(['annualSalary', 'leavingReason'])).max(2) }).strict(),
  z.object({ type: z.literal('UNDO_FILL'), requestId }).strict(),
  z.object({ type: z.literal('CLEAR_HIGHLIGHTS'), requestId }).strict(),
]);
export type ExtensionMessage = z.infer<typeof extensionMessageSchema>;
