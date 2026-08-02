export interface RecordFieldFillResult {
  elementId: string;
  fieldRole: string;
  status:
    | 'success'
    | 'fill-failed'
    | 'skipped'
    | 'needs-date-day'
    | 'unsupported-control'
    | 'group-not-found'
    | 'control-not-found'
    | 'panel-not-opened'
    | 'panel-not-associated'
    | 'navigation-failed'
    | 'option-not-found'
    | 'verification-failed';
  message?: string;
}
