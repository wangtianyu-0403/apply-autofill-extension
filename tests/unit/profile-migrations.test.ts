import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../../src/domain/profile/profile.defaults';
import { migrateProfile } from '../../src/domain/profile/profile.migrations';

describe('profile migrations', () => {
  it('migrates legacy work and project date strings without inventing precision', () => {
    const legacy = {
      ...createDefaultProfile(),
      schemaVersion: 1,
      experiences: [{ id: 'work-1', organization: '示例科技', title: '工程师', startDate: '2025-01', endDate: '2026-02-03', description: '虚构工作经历' }],
      projects: [{ id: 'project-1', name: '示例项目', description: '虚构项目' }],
    };
    const migrated = migrateProfile(legacy);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.experiences[0]).toMatchObject({ companyName: '示例科技', positionTitle: '工程师', startDate: { value: '2025-01', precision: 'month' }, endDate: { value: '2026-02-03', precision: 'day' }, isCurrent: false });
    expect(migrated.projects[0]).toMatchObject({ projectName: '示例项目', projectDescription: '虚构项目', isCurrent: false });
  });

  it('rejects a future schema version instead of rolling it back', () => {
    expect(() => migrateProfile({ ...createDefaultProfile(), schemaVersion: 99 })).toThrow(/newer|更新/iu);
  });

  it('does not overwrite a valid v2 profile when migration input is invalid', () => {
    expect(() => migrateProfile({ schemaVersion: 1, experiences: [{ startDate: '2025-99' }] })).toThrow();
  });
});
