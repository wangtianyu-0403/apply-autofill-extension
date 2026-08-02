import { beforeEach, describe, expect, it } from 'vitest';
import { fillMatches } from '../../src/browser/filler/fill';

describe('fillMatches security boundary', () => {
  beforeEach(() => {
    document.body.innerHTML = '<input data-apply-autofill-id="identity" value="original">';
  });

  it('never fills a sensitive match even when it is supplied to the filler', () => {
    const summary = fillMatches([{ elementId: 'identity', profileField: 'personal.idNumber', value: '110101199001010000', confidence: 1, reasons: ['test'], riskLevel: 'sensitive' }]);
    expect(document.querySelector<HTMLInputElement>('input')?.value).toBe('original');
    expect(summary).toEqual({ succeeded: 0, failed: 0, skipped: 1 });
  });
});
