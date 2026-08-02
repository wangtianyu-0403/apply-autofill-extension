import { describe, expect, it } from 'vitest';
import { normalizeText } from '../../src/domain/fields/field-normalizer';

describe('normalizeText', () => {
  it.each([
    ['手机号码 *', '手机号码'],
    ['mobile_phone', 'mobile phone'],
    ['GraduationDate', 'graduation date'],
    ['E-mail Address', 'email address'],
    ['Ｆｕｌｌ：Ｎａｍｅ', 'full name'],
  ])('normalizes %s', (input, expected) => expect(normalizeText(input)).toBe(expected));
});
