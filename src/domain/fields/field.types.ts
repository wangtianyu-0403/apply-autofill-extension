export interface FieldOption { value: string; text: string }

export interface FieldDescriptor {
  fieldId: string;
  tagName: string;
  inputType?: string;
  name?: string;
  id?: string;
  labelText?: string;
  ariaLabel?: string;
  placeholder?: string;
  nearbyText?: string;
  sectionTitle?: string;
  options?: FieldOption[];
  required: boolean;
  disabled: boolean;
  readonly: boolean;
}

export type RiskLevel = 'normal' | 'sensitive' | 'blocked';

export interface FieldMatch {
  elementId: string;
  profileField: string;
  value: string | boolean | string[];
  confidence: number;
  reasons: string[];
  riskLevel: RiskLevel;
}

export interface FieldDefinition {
  key: string;
  aliases: string[];
  negativeAliases?: string[];
  allowedTypes: string[];
  sections?: string[];
  sensitivity: RiskLevel;
  transform?: string;
}
