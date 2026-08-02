export interface FieldOption { value: string; text: string }

export type ControlKind =
  | 'native-input'
  | 'ant-input'
  | 'phoenix-input'
  | 'native-select'
  | 'native-textarea'
  | 'contenteditable'
  | 'ant-combobox'
  | 'ant-cascader'
  | 'phoenix-select'
  | 'ant-day-picker'
  | 'phoenix-month-picker'
  | 'phoenix-current-checkbox'
  | 'custom-combobox';

export type FieldScanStatus = 'candidate' | 'unsupported-control';
export type LabelSource = 'element-labels' | 'label-for' | 'ancestor-label' | 'aria-label' | 'aria-labelledby' | 'ant-form-item' | 'phoenix-form-item' | 'ancestor-sibling' | 'table-row' | 'placeholder';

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
  controlKind?: ControlKind;
  status?: FieldScanStatus;
  labelSource?: LabelSource;
  unsupportedReason?: string;
  groupId?: string;
  recordKind?: 'work' | 'project';
  fieldRole?: string;
  requiredDatePrecision?: 'month' | 'day';
  locator?: ElementLocator;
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

export interface FieldDiagnostic {
  elementId: string;
  labelText?: string;
  controlKind?: ControlKind;
  status: 'matched' | 'unmatched' | 'unsupported-control';
  profileField?: string;
  confidence?: number;
  reasons?: string[];
  message?: string;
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
import type { ElementLocator } from '../../browser/locator/runtime-locator';
