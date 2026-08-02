export type DateTraceStage = 'resolve-group' | 'resolve-control' | 'dispatch-open' | 'wait-panel' | 'associate-panel' | 'navigate-year' | 'navigate-month' | 'select-date' | 'verify-value';
export type DateTraceFinalStatus = 'success' | 'group-not-found' | 'control-not-found' | 'panel-not-opened' | 'panel-not-associated' | 'navigation-failed' | 'option-not-found' | 'verification-failed' | 'needs-date-day';

export interface DateFillTrace {
  groupId: string;
  fieldRole: 'startDate' | 'endDate';
  adapterId?: string;
  targetDate?: string;
  stages: Array<{ stage: DateTraceStage; status: 'success' | 'failed'; message?: string; elapsedMs: number }>;
  finalStatus: DateTraceFinalStatus;
}

export interface RecordFillTrace {
  groupId: string;
  profileId: string;
  startedAt: string;
  dateTraces: DateFillTrace[];
}

const starts = new WeakMap<DateFillTrace, number>();

export function createDateFillTrace(groupId: string, fieldRole: 'startDate' | 'endDate', targetDate?: string): DateFillTrace {
  const trace: DateFillTrace = { groupId, fieldRole, stages: [], finalStatus: 'control-not-found' };
  if (targetDate) trace.targetDate = targetDate.length === 10 ? `${targetDate.slice(0, 8)}**` : targetDate;
  starts.set(trace, performance.now());
  return trace;
}

export function addDateStage(trace: DateFillTrace, stage: DateTraceStage, status: 'success' | 'failed', message?: string): void {
  const entry = { stage, status, elapsedMs: Math.round(performance.now() - (starts.get(trace) ?? performance.now())), ...(message ? { message } : {}) };
  trace.stages.push(entry);
}
