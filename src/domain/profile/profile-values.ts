import type { UserProfile } from './profile.schema';

export function flattenProfile(profile: UserProfile): Record<string, string | undefined> {
  return {
    'personal.fullNameZh': profile.personal.fullNameZh,
    'personal.fullNameEn': profile.personal.fullNameEn,
    'personal.firstName': profile.personal.firstName,
    'personal.lastName': profile.personal.lastName,
    'personal.birthday': profile.personal.birthday,
    'personal.currentCity': profile.personal.currentCity,
    'personal.gender': profile.personal.gender,
    'personal.idNumber': profile.personal.idNumber,
    'personal.maritalStatus': profile.personal.maritalStatus,
    'contact.mobile': profile.contact.mobile,
    'contact.email': profile.contact.email,
    'jobPreference.desiredRole': profile.jobPreference.desiredRole,
    'jobPreference.salaryExpectation': profile.jobPreference.salaryExpectation,
  };
}
