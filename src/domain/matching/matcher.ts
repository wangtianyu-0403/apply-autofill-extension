import { BLOCKED_ALIASES, FIELD_DEFINITIONS } from '../fields/field-definitions';
import { normalizeText } from '../fields/field-normalizer';
import type { FieldDefinition, FieldDescriptor, FieldMatch } from '../fields/field.types';

type ProfileValues = Record<string, string | boolean | string[] | undefined>;

const normalizeList = (items: string[] | undefined) => (items ?? []).map(normalizeText);
const includesAlias = (text: string, aliases: string[]) => aliases.some((alias) => text.includes(normalizeText(alias)));

function scoreDefinition(field: FieldDescriptor, definition: FieldDefinition): { score: number; reasons: string[] } {
  const label = normalizeText(field.labelText ?? '');
  const aria = normalizeText(field.ariaLabel ?? '');
  const identity = normalizeText(`${field.name ?? ''} ${field.id ?? ''}`);
  const placeholder = normalizeText(field.placeholder ?? '');
  const section = normalizeText(field.sectionTitle ?? '');
  const context = normalizeText(`${label} ${aria} ${identity} ${placeholder} ${field.nearbyText ?? ''} ${section}`);
  const aliases = normalizeList(definition.aliases);
  const reasons: string[] = [];
  let score = 0;
  let exactLabel = false;
  let identityMatch = false;
  let sectionMatch = false;
  let typeMatch = false;

  if (aliases.includes(label) && label) { score += 40; exactLabel = true; reasons.push(`Label“${field.labelText}”精确命中`); }
  else if (includesAlias(label, definition.aliases)) { score += 30; reasons.push(`Label“${field.labelText}”命中别名`); }
  if (includesAlias(aria, definition.aliases)) { score += 25; reasons.push('aria-label 命中别名'); }
  if (includesAlias(identity, definition.aliases)) { score += 20; identityMatch = true; reasons.push('name/id 命中别名'); }
  if (includesAlias(placeholder, definition.aliases)) { score += 15; reasons.push('placeholder 命中别名'); }
  if (definition.sections && includesAlias(section, definition.sections)) { score += 15; sectionMatch = true; reasons.push(`区域“${field.sectionTitle}”匹配`); }
  if (definition.allowedTypes.includes(field.inputType ?? field.tagName)) { score += 10; typeMatch = true; reasons.push(`输入类型 ${field.inputType ?? field.tagName} 兼容`); }
  const stableContainerLabel = field.labelSource === 'ant-form-item' || field.labelSource === 'phoenix-form-item';
  const knownInputControl = field.controlKind === 'ant-input' || field.controlKind === 'phoenix-input';
  if (exactLabel && stableContainerLabel) { score += 25; reasons.push('稳定表单项容器提供 Label'); }
  if (exactLabel && knownInputControl && typeMatch) { score += 15; reasons.push(`已识别 ${field.controlKind} 输入控件`); }
  if (exactLabel && identityMatch && sectionMatch && typeMatch) {
    score += 5;
    reasons.push('Label、标识、区域和类型证据一致');
  }
  if (definition.negativeAliases && includesAlias(context, definition.negativeAliases)) { score -= 40; reasons.push('命中负向关键词'); }
  if (field.inputType && !definition.allowedTypes.includes(field.inputType) && field.tagName !== 'textarea') { score -= 50; reasons.push('输入类型冲突'); }
  return { score, reasons };
}

export function matchFields(fields: FieldDescriptor[], values: ProfileValues): FieldMatch[] {
  const usedSingleValues = new Set<string>();
  const results: FieldMatch[] = [];
  for (const field of fields) {
    const context = normalizeText(`${field.labelText ?? ''} ${field.ariaLabel ?? ''} ${field.name ?? ''} ${field.id ?? ''} ${field.placeholder ?? ''} ${field.nearbyText ?? ''}`);
    if (field.disabled || field.readonly || field.status === 'unsupported-control' || field.groupId || includesAlias(context, BLOCKED_ALIASES)) continue;
    const candidates = FIELD_DEFINITIONS.map((definition) => ({ definition, ...scoreDefinition(field, definition) })).sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (!best || best.score < 48 || usedSingleValues.has(best.definition.key)) continue;
    const value = values[best.definition.key];
    if (value === undefined || value === '') continue;
    const confidence = Math.min(1, Math.max(0, best.score / 100));
    results.push({ elementId: field.fieldId, profileField: best.definition.key, value, confidence, reasons: best.reasons, riskLevel: best.definition.sensitivity });
    usedSingleValues.add(best.definition.key);
  }
  return results;
}
