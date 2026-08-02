import { createDefaultProfile } from '../domain/profile/profile.defaults';
import { userProfileSchema, type UserProfile } from '../domain/profile/profile.schema';
import { STORAGE_KEYS } from './storage.keys';

export async function getProfile(): Promise<UserProfile> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.profile);
  const parsed = userProfileSchema.safeParse(stored[STORAGE_KEYS.profile]);
  return parsed.success ? parsed.data : createDefaultProfile();
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const validated = userProfileSchema.parse({ ...profile, updatedAt: new Date().toISOString() });
  const current = await browser.storage.local.get(STORAGE_KEYS.profile);
  await browser.storage.local.set({
    [STORAGE_KEYS.backup]: current[STORAGE_KEYS.profile],
    [STORAGE_KEYS.profile]: validated,
    [STORAGE_KEYS.schemaVersion]: validated.schemaVersion,
  });
}

export function parseProfileImport(text: string): UserProfile {
  if (new Blob([text]).size > 2 * 1024 * 1024) throw new Error('导入文件不能超过 2 MB');
  return userProfileSchema.parse(JSON.parse(text) as unknown);
}

export async function clearProfileData(): Promise<void> {
  await browser.storage.local.clear();
}
