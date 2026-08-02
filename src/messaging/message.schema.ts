import { z } from 'zod';
import { projectExperienceSchema, workExperienceSchema } from '../domain/profile/profile.schema';

const requestId = z.string().uuid();
const fieldDescriptor = z.object({
  fieldId: z.string().max(200), tagName: z.string().max(30), inputType: z.string().max(30).optional(),
  name: z.string().max(500).optional(), id: z.string().max(500).optional(), labelText: z.string().max(2_000).optional(),
  ariaLabel: z.string().max(2_000).optional(), placeholder: z.string().max(2_000).optional(), nearbyText: z.string().max(2_000).optional(),
  sectionTitle: z.string().max(2_000).optional(), options: z.array(z.object({ value: z.string().max(2_000), text: z.string().max(2_000) })).max(500).optional(),
  required: z.boolean(), disabled: z.boolean(), readonly: z.boolean(),
  controlKind: z.enum(['native-input', 'ant-input', 'phoenix-input', 'native-select', 'native-textarea', 'contenteditable', 'ant-combobox', 'ant-cascader', 'phoenix-select', 'ant-day-picker', 'phoenix-month-picker', 'phoenix-current-checkbox', 'custom-combobox']).optional(),
  status: z.enum(['candidate', 'unsupported-control']).optional(),
  labelSource: z.enum(['element-labels', 'label-for', 'ancestor-label', 'aria-label', 'aria-labelledby', 'ant-form-item', 'phoenix-form-item', 'ancestor-sibling', 'table-row', 'placeholder']).optional(),
  unsupportedReason: z.string().max(2_000).optional(),
  groupId: z.string().max(200).optional(), recordKind: z.enum(['work', 'project']).optional(), fieldRole: z.string().max(100).optional(), requiredDatePrecision: z.enum(['month', 'day']).optional(),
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
  z.object({ type: z.literal('FILL_RECORD_GROUP'), requestId, groupId: z.string().max(200), recordKind: z.literal('work'), record: workExperienceSchema, fields: z.array(fieldDescriptor).max(100), adapterId: z.string().max(100), datePrecision: z.enum(['month', 'day']), confirmedRiskFields: z.array(z.enum(['annualSalary', 'leavingReason'])).max(2) }).strict(),
  z.object({ type: z.literal('FILL_RECORD_GROUP'), requestId, groupId: z.string().max(200), recordKind: z.literal('project'), record: projectExperienceSchema, fields: z.array(fieldDescriptor).max(100), adapterId: z.string().max(100), datePrecision: z.enum(['month', 'day']), confirmedRiskFields: z.array(z.enum(['annualSalary', 'leavingReason'])).max(2) }).strict(),
  z.object({ type: z.literal('UNDO_FILL'), requestId }).strict(),
  z.object({ type: z.literal('CLEAR_HIGHLIGHTS'), requestId }).strict(),
]);
export type ExtensionMessage = z.infer<typeof extensionMessageSchema>;
