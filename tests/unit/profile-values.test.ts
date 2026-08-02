import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../../src/domain/profile/profile.defaults';
import { flattenProfile } from '../../src/domain/profile/profile-values';

describe('flattenProfile', () => {
  it('exposes every configured beta profile field to the matcher', () => {
    const profile = createDefaultProfile();
    profile.personal.fullNameEn = 'Alex Chen';
    profile.jobPreference.desiredRole = 'Software Engineer';
    const values = flattenProfile(profile);
    expect(values['personal.fullNameEn']).toBe('Alex Chen');
    expect(values['jobPreference.desiredRole']).toBe('Software Engineer');
  });
});
