export interface RecordFieldFillResult {
  elementId: string;
  fieldRole: string;
  status: 'success' | 'fill-failed' | 'skipped' | 'needs-date-day' | 'unsupported-control';
  message?: string;
}
