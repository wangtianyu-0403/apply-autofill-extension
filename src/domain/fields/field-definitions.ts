import type { FieldDefinition } from './field.types';

export const FIELD_DEFINITIONS: FieldDefinition[] = [
  { key: 'personal.fullNameZh', aliases: ['姓名', '中文姓名', 'name', 'full name'], negativeAliases: ['学校名称', '公司名称', '联系人姓名'], allowedTypes: ['text'], sections: ['个人信息', '基本信息', 'personal information'], sensitivity: 'normal' },
  { key: 'personal.fullNameEn', aliases: ['英文姓名', 'english name', 'name in english'], negativeAliases: ['公司英文名称', '学校英文名称', '项目英文名称'], allowedTypes: ['text'], sections: ['个人信息', '基本信息', 'personal information'], sensitivity: 'normal' },
  { key: 'personal.firstName', aliases: ['名', 'first name', 'given name'], allowedTypes: ['text'], sensitivity: 'normal' },
  { key: 'personal.lastName', aliases: ['姓', 'last name', 'family name', 'surname'], allowedTypes: ['text'], sensitivity: 'normal' },
  { key: 'contact.mobile', aliases: ['手机号', '手机号码', '联系电话', 'mobile', 'mobile phone', 'phone number', 'cell phone'], negativeAliases: ['紧急联系人电话', '家庭电话', '公司电话'], allowedTypes: ['tel', 'text'], sections: ['联系方式', '个人信息', 'contact'], sensitivity: 'normal' },
  { key: 'contact.email', aliases: ['邮箱', '电子邮箱', 'email', 'email address'], negativeAliases: ['推荐人邮箱', '紧急联系人邮箱'], allowedTypes: ['email', 'text'], sections: ['联系方式', '个人信息', 'contact'], sensitivity: 'normal' },
  { key: 'personal.birthday', aliases: ['出生日期', '生日', 'date of birth', 'birthday'], allowedTypes: ['date', 'text'], sensitivity: 'normal', transform: 'date' },
  { key: 'personal.currentCity', aliases: ['现居住城市', '现居地', '常住地', 'current city', 'city of residence'], allowedTypes: ['text', 'select-one'], sensitivity: 'normal' },
  { key: 'jobPreference.desiredRole', aliases: ['期望岗位', '申请职位', '应聘职位', 'desired role', 'position applied for'], negativeAliases: ['公司名称', '项目名称', '学校名称', 'company name', 'project name'], allowedTypes: ['text', 'select-one'], sections: ['求职意向', '职位申请', 'job preference', 'application'], sensitivity: 'normal' },
  { key: 'personal.gender', aliases: ['性别', 'gender', 'sex'], allowedTypes: ['select-one', 'text'], sensitivity: 'sensitive' },
  { key: 'personal.idNumber', aliases: ['身份证号', '证件号码', 'id number', 'identity number'], allowedTypes: ['text'], sensitivity: 'sensitive' },
  { key: 'personal.maritalStatus', aliases: ['婚姻状况', 'marital status'], allowedTypes: ['select-one', 'text'], sensitivity: 'sensitive' },
  { key: 'jobPreference.salaryExpectation', aliases: ['期望薪资', '薪资期望', 'expected salary'], allowedTypes: ['text', 'number'], sensitivity: 'sensitive' },
];

export const BLOCKED_ALIASES = ['验证码', 'captcha', '密码', 'password', '银行卡', 'bank card', '支付', 'payment', '隐私政策', 'privacy policy', '信息真实', 'background check', '背景调查', '岗位调剂', '人才库'];
