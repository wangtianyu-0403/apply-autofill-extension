import { describe, expect, it } from 'vitest';
import { matchFields } from '../../src/domain/matching/matcher';
import type { FieldDescriptor } from '../../src/domain/fields/field.types';

const field = (overrides: Partial<FieldDescriptor>): FieldDescriptor => ({ fieldId: 'f1', tagName: 'input', inputType: 'text', required: false, disabled: false, readonly: false, ...overrides });

describe('matchFields', () => {
  it('matches a bilingual mobile field with an explanation', () => {
    const [match] = matchFields([field({ labelText: '联系电话', inputType: 'tel', sectionTitle: '个人信息' })], { 'contact.mobile': '13800000000' });
    expect(match?.profileField).toBe('contact.mobile');
    expect(match?.confidence).toBeGreaterThanOrEqual(0.5);
    expect(match?.reasons.length).toBeGreaterThan(1);
  });
  it('rejects emergency contact through negative context', () => expect(matchFields([field({ labelText: '紧急联系人电话', inputType: 'tel' })], { 'contact.mobile': '13800000000' })).toHaveLength(0));
  it('never matches blocked consent fields', () => expect(matchFields([field({ labelText: '我同意隐私政策', inputType: 'checkbox' })], { 'personal.fullNameZh': '张三' })).toHaveLength(0));
  it('marks identity number sensitive', () => expect(matchFields([field({ labelText: '身份证号' })], { 'personal.idNumber': '110101199001010000' })[0]?.riskLevel).toBe('sensitive'));
});
