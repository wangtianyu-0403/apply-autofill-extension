import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { fillMatches, undoLastFill } from '../../src/browser/filler/fill';
import { scanDocument } from '../../src/browser/scanner/dom-scanner';
import { matchFields } from '../../src/domain/matching/matcher';
import { buildFieldDiagnostics } from '../../src/domain/matching/field-diagnostics';

async function loadFixture(name: string): Promise<void> {
  document.body.innerHTML = await readFile(
    path.resolve(`tests/fixtures/real-world/${name}.html`),
    'utf8',
  );
}

describe('real-world field fixtures', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('resolves, matches and safely fills the Ant name input without submitting', async () => {
    await loadFixture('ant-name-input');
    let submitCount = 0;
    const form = document.createElement('form');
    form.addEventListener('submit', (event) => { event.preventDefault(); submitCount++; });
    form.append(...Array.from(document.body.childNodes));
    document.body.append(form);
    const [descriptor] = scanDocument();
    expect(descriptor).toMatchObject({ labelText: '姓名', controlKind: 'ant-input' });
    const [match] = matchFields([descriptor!], { 'personal.fullNameZh': '测试用户' });
    expect(match).toMatchObject({ profileField: 'personal.fullNameZh' });
    expect(match!.confidence).toBeGreaterThanOrEqual(0.88);
    const input = document.querySelector<HTMLInputElement>('input')!;
    const events: string[] = [];
    input.addEventListener('input', () => events.push('input'));
    input.addEventListener('change', () => events.push('change'));
    expect(fillMatches([match!]).succeeded).toBe(1);
    expect(input.value).toBe('测试用户');
    expect(events).toEqual(['input', 'change']);
    expect(submitCount).toBe(0);
  });

  it('resolves Phoenix email without leaking validation text and supports undo', async () => {
    await loadFixture('phoenix-email-input');
    const [descriptor] = scanDocument();
    expect(descriptor).toMatchObject({ labelText: '邮箱', controlKind: 'phoenix-input' });
    expect(descriptor?.nearbyText ?? '').not.toContain('必填');
    expect(descriptor?.sectionTitle ?? '').not.toContain('必填');
    const [match] = matchFields([descriptor!], { 'contact.email': 'beta.user@example.test' });
    expect(match).toMatchObject({ profileField: 'contact.email' });
    expect(match!.confidence).toBeGreaterThanOrEqual(0.88);
    expect(fillMatches([match!]).succeeded).toBe(1);
    expect(document.querySelector<HTMLInputElement>('input')?.value).toBe('beta.user@example.test');
    expect(undoLastFill()).toBe(1);
    expect(document.querySelector<HTMLInputElement>('input')?.value).toBe('');
  });

  it.each([
    ['ant-address-cascader-closed', '现家庭住址', 'ant-cascader'],
    ['phoenix-degree-select-closed', '最高学位', 'phoenix-select'],
  ])('reports %s as one unsupported logical control', async (fixture, labelText, controlKind) => {
    await loadFixture(fixture);
    const fields = scanDocument();
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ labelText, controlKind, status: 'unsupported-control' });
  });

  it('produces value-free diagnostics for all four fixture outcomes', async () => {
    const fixtureNames = ['ant-name-input', 'phoenix-email-input', 'ant-address-cascader-closed', 'phoenix-degree-select-closed'];
    document.body.innerHTML = (await Promise.all(fixtureNames.map((name) => readFile(path.resolve(`tests/fixtures/real-world/${name}.html`), 'utf8')))).join('');
    const fields = scanDocument();
    const matches = matchFields(fields, {
      'personal.fullNameZh': '测试用户',
      'contact.email': 'beta.user@example.test',
    });
    const diagnostics = buildFieldDiagnostics(fields, matches);
    expect(diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({ labelText: '姓名', status: 'matched', profileField: 'personal.fullNameZh', controlKind: 'ant-input' }),
      expect.objectContaining({ labelText: '邮箱', status: 'matched', profileField: 'contact.email', controlKind: 'phoenix-input' }),
      expect.objectContaining({ labelText: '现家庭住址', status: 'unsupported-control', controlKind: 'ant-cascader' }),
      expect.objectContaining({ labelText: '最高学位', status: 'unsupported-control', controlKind: 'phoenix-select' }),
    ]));
    expect(JSON.stringify(diagnostics)).not.toContain('测试用户');
    expect(JSON.stringify(diagnostics)).not.toContain('beta.user@example.test');
  });
});
