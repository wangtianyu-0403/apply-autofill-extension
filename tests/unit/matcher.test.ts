import { describe, expect, it } from 'vitest';
import { matchFields } from '../../src/domain/matching/matcher';
import type { FieldDescriptor } from '../../src/domain/fields/field.types';

const field = (overrides: Partial<FieldDescriptor>): FieldDescriptor => ({ fieldId: 'f1', tagName: 'input', inputType: 'text', required: false, disabled: false, readonly: false, ...overrides });

describe('matchFields', () => {
  it.each([
    ['personal.fullNameZh', field({ labelText: '姓名', name: 'fullName', sectionTitle: '个人信息' }), '张三'],
    ['contact.mobile', field({ labelText: '联系电话', id: 'mobile', inputType: 'tel', sectionTitle: '个人信息' }), '13800000000'],
    ['contact.email', field({ labelText: 'Email Address', id: 'email', inputType: 'email', sectionTitle: 'Contact' }), 'test@example.com'],
  ])('calibrates converging evidence for %s above the auto-select threshold', (key, descriptor, value) => {
    const [match] = matchFields([descriptor], { [key]: value });
    expect(match?.profileField).toBe(key);
    expect(match?.confidence).toBeGreaterThanOrEqual(0.88);
  });

  it('matches a bilingual mobile field with an explanation', () => {
    const [match] = matchFields([field({ labelText: '联系电话', inputType: 'tel', sectionTitle: '个人信息' })], { 'contact.mobile': '13800000000' });
    expect(match?.profileField).toBe('contact.mobile');
    expect(match?.confidence).toBeGreaterThanOrEqual(0.5);
    expect(match?.reasons.length).toBeGreaterThan(1);
  });
  it('rejects emergency contact through negative context', () => expect(matchFields([field({ labelText: '紧急联系人电话', inputType: 'tel' })], { 'contact.mobile': '13800000000' })).toHaveLength(0));
  it('rejects referrer email through negative context', () => expect(matchFields([field({ labelText: '推荐人邮箱', inputType: 'email' })], { 'contact.email': 'test@example.com' })).toHaveLength(0));
  it('never matches blocked consent fields', () => expect(matchFields([field({ labelText: '我同意隐私政策', inputType: 'checkbox' })], { 'personal.fullNameZh': '张三' })).toHaveLength(0));
  it('does not infer a person from an ambiguous name label', () => expect(matchFields([field({ labelText: '名称' })], { 'personal.fullNameZh': '张三', 'personal.firstName': '三' })).toHaveLength(0));

  it.each(['English Name', 'Name in English'])('matches English full name alias %s', (labelText) => {
    const [match] = matchFields([field({ labelText, name: 'englishName', sectionTitle: 'Personal Information' })], { 'personal.fullNameEn': 'Alex Chen' });
    expect(match?.profileField).toBe('personal.fullNameEn');
  });

  it.each(['期望岗位', '申请职位', 'Desired Role'])('matches desired role alias %s', (labelText) => {
    const [match] = matchFields([field({ labelText, name: 'desiredRole', sectionTitle: '求职意向' })], { 'jobPreference.desiredRole': 'Software Engineer' });
    expect(match?.profileField).toBe('jobPreference.desiredRole');
  });

  it.each(['公司名称', '项目名称'])('does not mistake %s for desired role', (labelText) => {
    expect(matchFields([field({ labelText, name: 'name' })], { 'jobPreference.desiredRole': 'Software Engineer' })).toHaveLength(0);
  });
  it('marks identity number sensitive', () => expect(matchFields([field({ labelText: '身份证号' })], { 'personal.idNumber': '110101199001010000' })[0]?.riskLevel).toBe('sensitive'));
});
