import { matchFields } from '../src/domain/matching/matcher';
import type { FieldDescriptor } from '../src/domain/fields/field.types';
import { flattenProfile } from '../src/domain/profile/profile-values';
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
    return getProfile().then((profile) => ({ requestId: message.requestId, matches: matchFields(message.fields as FieldDescriptor[], flattenProfile(profile)) }));
  });
});
