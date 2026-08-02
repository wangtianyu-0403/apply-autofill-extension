import type { UserProfile } from '../src/domain/profile/profile.schema';
import { matchFields } from '../src/domain/matching/matcher';
import type { FieldDescriptor } from '../src/domain/fields/field.types';
import { extensionMessageSchema } from '../src/messaging/message.schema';
import { getProfile } from '../src/storage/profile.repository';

function flattenProfile(profile: UserProfile): Record<string, string | undefined> {
  return {
    'personal.fullNameZh': profile.personal.fullNameZh, 'personal.firstName': profile.personal.firstName,
    'personal.lastName': profile.personal.lastName, 'personal.birthday': profile.personal.birthday,
    'personal.currentCity': profile.personal.currentCity, 'personal.gender': profile.personal.gender,
    'personal.idNumber': profile.personal.idNumber, 'personal.maritalStatus': profile.personal.maritalStatus,
    'contact.mobile': profile.contact.mobile, 'contact.email': profile.contact.email,
    'jobPreference.salaryExpectation': profile.jobPreference.salaryExpectation,
  };
}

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
