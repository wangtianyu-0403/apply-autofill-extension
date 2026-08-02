import { describe, expect, it } from 'vitest';
import { scanDocument } from '../../src/browser/scanner/dom-scanner';

describe('scanDocument beta support boundary', () => {
  it('skips radio inputs until radio groups are supported end to end', () => {
    document.body.innerHTML = '<label><input type="radio" name="gender" value="male">男</label>';
    expect(scanDocument()).toHaveLength(0);
  });

  it('does not claim fields inside open shadow roots', () => {
    document.body.innerHTML = '<div id="host"></div><input id="plain" aria-label="姓名">';
    const host = document.querySelector('#host')!;
    host.attachShadow({ mode: 'open' }).innerHTML = '<label>邮箱<input type="email"></label>';
    const fields = scanDocument();
    expect(fields).toHaveLength(1);
    expect(fields[0]?.id).toBe('plain');
  });
});
