import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findSemanticSection } from '../../src/browser/scanner/semantic-section-resolver';
import { scanPage } from '../../src/browser/scanner/page-scanner';

const fixture = readFileSync(resolve('tests/fixtures/real-world/enterprise-2/project-group.html'), 'utf8');

describe('real Phoenix project section hierarchy', () => {
  it('resolves a title outside each ux-standard-form', () => {
    document.body.innerHTML = fixture;
    const section = findSemanticSection(document, { titles: ['项目经历', '项目经验'], recordSelector: '.ux-standard-form .form', addButtonTexts: ['添加项目经历'] });
    expect(section?.title).toBe('项目经历');
    expect(section?.recordContainers).toHaveLength(2);
    expect(section?.recordContainers.every((record) => record.matches('.form'))).toBe(true);
  });

  it('returns two complete isolated groups from scanPage', () => {
    document.body.innerHTML = fixture;
    const result = scanPage(document);
    expect(result.recordGroups).toHaveLength(2);
    expect(result.detectedProfiles).toEqual([expect.objectContaining({ profileId: 'phoenix-month-project-history', confidence: 0.97 })]);
    for (const group of result.recordGroups) {
      expect(group.recordKind).toBe('project');
      expect(group.fields.map((field) => field.fieldRole).sort()).toEqual(['endDate', 'isCurrent', 'projectDescription', 'projectName', 'responsibilities', 'startDate'].sort());
    }
    expect(new Set(result.recordGroups.flatMap((group) => group.fields.map((field) => field.fieldId))).size).toBe(12);
    expect(result.fields.some((field) => /删除|添加项目经历/u.test(field.labelText ?? ''))).toBe(false);
  });
});
