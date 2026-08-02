import { z } from 'zod';
import { flexibleDateFromLegacy } from './flexible-date';
import { userProfileSchema, type UserProfile } from './profile.schema';

const optionalLegacyText = z.string().trim().max(10_000).optional();
const legacyExperience = z.object({
  id: z.string().min(1).max(100),
  organization: z.string().trim().min(1).max(500),
  title: optionalLegacyText,
  startDate: optionalLegacyText,
  endDate: optionalLegacyText,
  city: optionalLegacyText,
  description: optionalLegacyText,
}).strict();
const legacyProject = z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(500), description: optionalLegacyText }).strict();

const legacyProfileSchema = z.object({
  schemaVersion: z.literal(1),
  profileId: z.string(),
  updatedAt: z.string(),
  personal: z.record(z.string(), z.unknown()),
  contact: z.record(z.string(), z.unknown()),
  jobPreference: z.record(z.string(), z.unknown()),
  educations: z.array(z.unknown()),
  experiences: z.array(legacyExperience),
  projects: z.array(legacyProject),
    campusExperiences: z.array(legacyExperience),
  awards: z.array(z.unknown()),
  certificates: z.array(z.unknown()),
  languages: z.array(z.unknown()),
  skills: z.array(z.unknown()),
  commonAnswers: z.array(z.unknown()),
  customFields: z.array(z.unknown()),
  privacySettings: z.unknown(),
}).passthrough();

export function migrateProfile(input: unknown): UserProfile {
  if (!input || typeof input !== 'object') throw new Error('无效的资料数据');
  const version = (input as { schemaVersion?: unknown }).schemaVersion;
  if (typeof version === 'number' && version > 2) throw new Error('资料来自更新版本，当前扩展不能安全回滚');
  if (version === 2) return userProfileSchema.parse(input);
  const legacy = legacyProfileSchema.parse(input);
  return userProfileSchema.parse({
    ...legacy,
    schemaVersion: 2,
    experiences: legacy.experiences.map((item) => ({
      id: item.id,
      experienceType: 'other',
      companyName: item.organization,
      positionTitle: item.title,
      startDate: flexibleDateFromLegacy(item.startDate),
      endDate: flexibleDateFromLegacy(item.endDate),
      isCurrent: false,
      responsibilitiesAndAchievements: item.description,
    })),
    projects: legacy.projects.map((item) => ({
      id: item.id,
      projectName: item.name,
      isCurrent: false,
      projectDescription: item.description,
    })),
    campusExperiences: legacy.campusExperiences.map((item) => ({ id: item.id, name: item.organization, description: item.description })),
  });
}
