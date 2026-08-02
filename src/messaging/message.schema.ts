import { z } from 'zod';

const requestId = z.string().uuid();
const fieldDescriptor = z.object({
  fieldId: z.string().max(200), tagName: z.string().max(30), inputType: z.string().max(30).optional(),
  name: z.string().max(500).optional(), id: z.string().max(500).optional(), labelText: z.string().max(2_000).optional(),
  ariaLabel: z.string().max(2_000).optional(), placeholder: z.string().max(2_000).optional(), nearbyText: z.string().max(2_000).optional(),
  sectionTitle: z.string().max(2_000).optional(), options: z.array(z.object({ value: z.string().max(2_000), text: z.string().max(2_000) })).max(500).optional(),
  required: z.boolean(), disabled: z.boolean(), readonly: z.boolean(),
}).strict();
const fieldMatch = z.object({
  elementId: z.string().max(200), profileField: z.string().max(200),
  value: z.union([z.string().max(50_000), z.boolean(), z.array(z.string().max(10_000)).max(200)]),
  confidence: z.number().min(0).max(1), reasons: z.array(z.string().max(1_000)).max(20),
  riskLevel: z.enum(['normal', 'sensitive', 'blocked']),
}).strict();

export const extensionMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SCAN_PAGE'), requestId }).strict(),
  z.object({ type: z.literal('MATCH_FIELDS'), requestId, fields: z.array(fieldDescriptor).max(1_000) }).strict(),
  z.object({ type: z.literal('FILL_FIELDS'), requestId, matches: z.array(fieldMatch).max(1_000) }).strict(),
  z.object({ type: z.literal('UNDO_FILL'), requestId }).strict(),
  z.object({ type: z.literal('CLEAR_HIGHLIGHTS'), requestId }).strict(),
]);
export type ExtensionMessage = z.infer<typeof extensionMessageSchema>;
