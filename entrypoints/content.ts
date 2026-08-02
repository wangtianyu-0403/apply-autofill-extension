import { fillMatches, undoLastFill, clearHighlights } from '../src/browser/filler/fill';
import { scanPage } from '../src/browser/scanner/page-scanner';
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
        case 'SCAN_PAGE': return Promise.resolve({ requestId: parsed.data.requestId, ...scanPage() });
        case 'FILL_FIELDS': return Promise.resolve({ requestId: parsed.data.requestId, summary: fillMatches(parsed.data.matches as FieldMatch[]) });
        case 'FILL_RECORD_GROUP': {
          const group = parsed.data.group as unknown as PageRecordGroup;
          return fillRecordGroup(group, parsed.data.recordKind, parsed.data.record, parsed.data.confirmedRiskFields)
            .then((fillResult) => ({ requestId: parsed.data.requestId, ...fillResult }));
        }
        case 'UNDO_FILL': return Promise.resolve({ requestId: parsed.data.requestId, restored: undoLastFill() });
        case 'CLEAR_HIGHLIGHTS': clearHighlights(); return Promise.resolve({ requestId: parsed.data.requestId });
        default: return undefined;
      }
    });
  },
});
