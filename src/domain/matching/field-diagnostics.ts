import type { FieldDescriptor, FieldDiagnostic, FieldMatch } from '../fields/field.types';

export function buildFieldDiagnostics(fields: FieldDescriptor[], matches: FieldMatch[]): FieldDiagnostic[] {
  const matchesByElement = new Map(matches.map((match) => [match.elementId, match]));
  return fields.map((field) => {
    if (field.status === 'unsupported-control') {
      return {
        elementId: field.fieldId,
        ...(field.labelText ? { labelText: field.labelText } : {}),
        ...(field.controlKind ? { controlKind: field.controlKind } : {}),
        status: 'unsupported-control',
        ...(field.unsupportedReason ? { message: field.unsupportedReason } : {}),
      };
    }
    const match = matchesByElement.get(field.fieldId);
    if (!match) {
      return {
        elementId: field.fieldId,
        ...(field.labelText ? { labelText: field.labelText } : {}),
        ...(field.controlKind ? { controlKind: field.controlKind } : {}),
        status: 'unmatched',
      };
    }
    return {
      elementId: field.fieldId,
      ...(field.labelText ? { labelText: field.labelText } : {}),
      ...(field.controlKind ? { controlKind: field.controlKind } : {}),
      status: 'matched',
      profileField: match.profileField,
      confidence: match.confidence,
      reasons: match.reasons,
    };
  });
}
