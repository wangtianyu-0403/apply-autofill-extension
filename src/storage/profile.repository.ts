import { createDefaultProfile } from '../domain/profile/profile.defaults';
import { migrateProfile } from '../domain/profile/profile.migrations';
import { userProfileSchema, type UserProfile } from '../domain/profile/profile.schema';
import { STORAGE_KEYS } from './storage.keys';

export async function getProfile(): Promise<UserProfile> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.profile);
  const value = stored[STORAGE_KEYS.profile];
  if (!value) return createDefaultProfile();
  try { return migrateProfile(value); } catch (error) {
    const version = value && typeof value === 'object' ? (value as { schemaVersion?: unknown }).schemaVersion : undefined;
    if (typeof version === 'number' && version > 2) throw error;
    return createDefaultProfile();
  }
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
  return migrateProfile(JSON.parse(text) as unknown);
}

export async function clearProfileData(): Promise<void> {
  await browser.storage.local.clear();
}
