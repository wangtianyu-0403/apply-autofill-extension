import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../../src/domain/profile/profile.defaults';
import { userProfileSchema } from '../../src/domain/profile/profile.schema';

describe('userProfileSchema', () => {
  it('accepts a fresh versioned profile', () => expect(userProfileSchema.safeParse(createDefaultProfile()).success).toBe(true));
  it('rejects unknown imported keys', () => expect(userProfileSchema.safeParse({ ...createDefaultProfile(), script: 'alert(1)' }).success).toBe(false));
});
