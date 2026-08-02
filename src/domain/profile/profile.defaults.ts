import type { UserProfile } from './profile.schema';

export function createDefaultProfile(): UserProfile {
  return {
    schemaVersion: 2,
    profileId: crypto.randomUUID(),
    updatedAt: new Date().toISOString(),
    personal: {},
    contact: {},
    jobPreference: {},
    educations: [],
    experiences: [],
    projects: [],
    campusExperiences: [],
    awards: [],
    certificates: [],
    languages: [],
    skills: [],
    commonAnswers: [],
    customFields: [],
    privacySettings: { enabledSensitiveFields: [] },
  };
}
