import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveField, resolveGroup } from '../../src/browser/locator/runtime-locator';
import { scanPage } from '../../src/browser/scanner/page-scanner';

const projectFixture = readFileSync(resolve('tests/fixtures/real-world/enterprise-2/project-group.html'), 'utf8');

describe('runtime semantic locators', () => {
  it('re-resolves a Phoenix date after the entire form is replaced and scan ids disappear', () => {
    document.body.innerHTML = projectFixture;
    const scan = scanPage(document);
    const group = scan.recordGroups[1]!;
    const date = group.fields.find((field) => field.fieldRole === 'startDate')!;
    const originalGroup = resolveGroup(group.groupLocator, document)!;
    const replacement = originalGroup.cloneNode(true) as HTMLElement;
    replacement.querySelectorAll('[data-apply-autofill-id]').forEach((element) => element.removeAttribute('data-apply-autofill-id'));
    originalGroup.replaceWith(replacement);
    expect(originalGroup.isConnected).toBe(false);
    expect(resolveGroup(group.groupLocator, document)).toBe(replacement);
    expect(resolveField(date.locator, document)?.closest('.form')).toBe(replacement);
  });

  it('does not resolve a field into the other project record', () => {
    document.body.innerHTML = projectFixture;
    const scan = scanPage(document);
    const [first, second] = scan.recordGroups;
    const firstName = first!.fields.find((field) => field.fieldRole === 'projectName')!;
    expect(resolveField(firstName.locator, document)?.closest('.form')).toBe(resolveGroup(first!.groupLocator, document));
    expect(resolveField(firstName.locator, document)?.closest('.form')).not.toBe(resolveGroup(second!.groupLocator, document));
  });
});
