import { matchFields } from '../src/domain/matching/matcher';
import type { FieldDescriptor } from '../src/domain/fields/field.types';
import { flattenProfile } from '../src/domain/profile/profile-values';
import { buildFieldDiagnostics } from '../src/domain/matching/field-diagnostics';
import { extensionMessageSchema } from '../src/messaging/message.schema';
import { getProfile } from '../src/storage/profile.repository';

export default defineBackground(() => {
  void browser.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
  // WebExtension listener typings omit their supported Promise return type.
  // eslint-disable-next-line @typescript-eslint/no-misused-promises
  browser.runtime.onMessage.addListener((raw: unknown, sender) => {
    const parsed = extensionMessageSchema.safeParse(raw);
    if (!parsed.success || sender.id !== browser.runtime.id || parsed.data.type !== 'MATCH_FIELDS') return undefined;
    const message = parsed.data;
    return getProfile().then((profile) => {
      const fields = message.fields as FieldDescriptor[];
      const matches = matchFields(fields, flattenProfile(profile));
      return { requestId: message.requestId, matches, diagnostics: buildFieldDiagnostics(fields, matches), recordOptions: { work: profile.experiences, project: profile.projects } };
    });
  });
});
