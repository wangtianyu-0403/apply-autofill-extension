import { z } from 'zod';
import { flexibleDateSchema } from './flexible-date';

const optionalText = z.string().trim().max(10_000).optional();
const shortText = z.string().trim().max(500);

export const privacySettingsSchema = z.object({
  enabledSensitiveFields: z.array(z.string().max(100)).max(50).default([]),
});

export const educationSchema = z
  .object({
    id: z.string().min(1).max(100),
    schoolName: shortText,
    schoolNameEn: optionalText,
    degree: optionalText,
    educationLevel: optionalText,
    major: optionalText,
    majorEn: optionalText,
    startDate: optionalText,
    endDate: optionalText,
    graduationDate: optionalText,
    gpa: optionalText,
    gpaScale: optionalText,
    rank: optionalText,
    city: optionalText,
    description: optionalText,
  })
  .strict();

export const workExperienceSchema = z
  .object({
    id: z.string().min(1).max(100),
    experienceType: z.enum(['internship', 'full-time', 'part-time', 'other']),
    companyName: shortText,
    department: optionalText,
    positionTitle: optionalText,
    startDate: flexibleDateSchema.optional(),
    endDate: flexibleDateSchema.optional(),
    isCurrent: z.boolean(),
    workNature: optionalText,
    companyNature: optionalText,
    companySize: optionalText,
    industry: optionalText,
    annualSalary: optionalText,
    responsibilities: optionalText,
    achievements: optionalText,
    responsibilitiesAndAchievements: optionalText,
    leavingReason: optionalText,
  })
  .strict();

export const projectExperienceSchema = z.object({
  id: z.string().min(1).max(100),
  projectName: shortText,
  startDate: flexibleDateSchema.optional(),
  endDate: flexibleDateSchema.optional(),
  isCurrent: z.boolean(),
  projectDescription: optionalText,
  responsibilities: optionalText,
}).strict();

const namedRecordSchema = z
  .object({ id: z.string().min(1).max(100), name: shortText, description: optionalText })
  .strict();

export const userProfileSchema = z
  .object({
    schemaVersion: z.literal(2),
    profileId: z.string().min(1).max(100),
    updatedAt: z.string().datetime(),
    personal: z
      .object({
        fullNameZh: optionalText,
        fullNameEn: optionalText,
        firstName: optionalText,
        lastName: optionalText,
        gender: optionalText,
        birthday: optionalText,
        nationality: optionalText,
        hometown: optionalText,
        currentCity: optionalText,
        idNumber: optionalText,
        politicalStatus: optionalText,
        maritalStatus: optionalText,
        householdRegistration: optionalText,
      })
      .strict(),
    contact: z
      .object({
        mobile: optionalText,
        alternateMobile: optionalText,
        email: optionalText,
        alternateEmail: optionalText,
        wechat: optionalText,
        personalWebsite: optionalText,
        github: optionalText,
        linkedin: optionalText,
      })
      .strict(),
    jobPreference: z
      .object({ desiredRole: optionalText, desiredCity: optionalText, salaryExpectation: optionalText })
      .strict(),
    educations: z.array(educationSchema).max(50),
    experiences: z.array(workExperienceSchema).max(100),
    projects: z.array(projectExperienceSchema).max(100),
    campusExperiences: z.array(namedRecordSchema).max(100),
    awards: z.array(namedRecordSchema).max(100),
    certificates: z.array(namedRecordSchema).max(100),
    languages: z.array(namedRecordSchema).max(100),
    skills: z.array(namedRecordSchema).max(200),
    commonAnswers: z.array(
      z.object({
        id: z.string().min(1).max(100),
        questionCategory: shortText,
        questionAliases: z.array(shortText).max(50),
        answer: z.string().max(50_000),
        maxLength: z.number().int().positive().optional(),
        tags: z.array(shortText).max(50).optional(),
      }).strict(),
    ).max(100),
    customFields: z.array(z.object({ id: z.string(), label: shortText, value: z.string().max(10_000) }).strict()).max(200),
    privacySettings: privacySettingsSchema,
  })
  .strict();

export type UserProfile = z.infer<typeof userProfileSchema>;
export type WorkExperience = z.infer<typeof workExperienceSchema>;
export type ProjectExperience = z.infer<typeof projectExperienceSchema>;
