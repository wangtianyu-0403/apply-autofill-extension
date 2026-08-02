import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanDocument } from '../../src/browser/scanner/dom-scanner';
import { detectRecordGroups } from '../../src/browser/adapters/experience-groups';

const fixture = (path: string) => readFileSync(resolve(`tests/fixtures/real-world/${path}`), 'utf8');

describe('sampled experience grouping profiles', () => {
  it('creates two independent Ant work group ids without relying on field ids', () => {
    document.body.innerHTML = fixture('enterprise-1/work-group.html').replaceAll('_0', '_1') + fixture('enterprise-1/work-group.html').replaceAll('_0', '_2');
    const groups = detectRecordGroups(scanDocument());
    expect(groups.map((group) => [group.recordKind, group.groupId, group.datePrecision])).toEqual([
      ['work', 'ant-work-1', 'day'],
      ['work', 'ant-work-2', 'day'],
    ]);
  });

  it('creates one group for each nearest Phoenix project form', () => {
    const item = fixture('enterprise-2/project-group.html');
    document.body.innerHTML = item.replace('data-record="project"', 'data-record="project-a"') + item.replace('data-record="project"', 'data-record="project-b"');
    const groups = detectRecordGroups(scanDocument());
    expect(groups).toHaveLength(2);
    expect(new Set(groups.map((group) => group.groupId)).size).toBe(2);
    expect(groups.every((group) => group.recordKind === 'project' && group.datePrecision === 'month')).toBe(true);
  });

  it('keeps work records out of project groups and project records out of work groups', () => {
    document.body.innerHTML = fixture('enterprise-1/work-group.html') + fixture('enterprise-2/project-group.html');
    const groups = detectRecordGroups(scanDocument());
    expect(groups.find((group) => group.recordKind === 'work')?.fields.some((field) => field.fieldRole === 'projectName')).toBe(false);
    expect(groups.find((group) => group.recordKind === 'project')?.fields.some((field) => field.fieldRole === 'companyName')).toBe(false);
  });

  it('reports an ambiguous Ant group without auto-fill eligibility when no stable index or repeated container exists', () => {
    document.body.innerHTML = '<section class="form-cell"><h2>工作履历</h2><div class="ant-form-item"><div class="ant-form-item-label"><label>企业名称</label></div><input class="ant-input"></div><div>添加新的工作履历</div></section>';
    const [group] = detectRecordGroups(scanDocument());
    expect(group?.status).toBe('ambiguous-group');
    expect(group?.autoFillEligible).toBe(false);
  });
});
