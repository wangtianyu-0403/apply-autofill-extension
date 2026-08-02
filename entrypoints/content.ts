import { fillMatches, undoLastFill, clearHighlights } from '../src/browser/filler/fill';
import { scanDocument } from '../src/browser/scanner/dom-scanner';
import { fillRecordGroup } from '../src/browser/filler/record-filler';
import type { PageRecordGroup } from '../src/browser/adapters/experience-groups';
import type { FieldMatch } from '../src/domain/fields/field.types';
import { extensionMessageSchema } from '../src/messaging/message.schema';
import '../src/browser/highlighting/highlight.css';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  registration: 'runtime',
  main() {
    // WebExtension listener typings omit their supported Promise return type.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    browser.runtime.onMessage.addListener((raw: unknown) => {
      const parsed = extensionMessageSchema.safeParse(raw);
      if (!parsed.success) return undefined;
      switch (parsed.data.type) {
        case 'SCAN_PAGE': return Promise.resolve({ requestId: parsed.data.requestId, fields: scanDocument() });
        case 'FILL_FIELDS': return Promise.resolve({ requestId: parsed.data.requestId, summary: fillMatches(parsed.data.matches as FieldMatch[]) });
        case 'FILL_RECORD_GROUP': {
          const fields = parsed.data.fields.filter((field) => Boolean(field.fieldRole)) as unknown as PageRecordGroup['fields'];
          const group: PageRecordGroup = { adapterId: parsed.data.adapterId, groupId: parsed.data.groupId, recordKind: parsed.data.recordKind, datePrecision: parsed.data.datePrecision, fields, status: 'ready', autoFillEligible: true };
          return fillRecordGroup(group, parsed.data.recordKind, parsed.data.record, parsed.data.confirmedRiskFields).then((results) => ({ requestId: parsed.data.requestId, results }));
        }
        case 'UNDO_FILL': return Promise.resolve({ requestId: parsed.data.requestId, restored: undoLastFill() });
        case 'CLEAR_HIGHLIGHTS': clearHighlights(); return Promise.resolve({ requestId: parsed.data.requestId });
        default: return undefined;
      }
    });
  },
});
