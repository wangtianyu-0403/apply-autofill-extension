import { RefreshCw, RotateCcw, ScanSearch, Settings2, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import type { FieldDescriptor, FieldDiagnostic, FieldMatch } from '../../src/domain/fields/field.types';
import type { ProjectExperience, WorkExperience } from '../../src/domain/profile/profile.schema';
import type { PageRecordGroup, RecordGroupField } from '../../src/browser/adapters/experience-groups';

type Status = 'idle' | 'scanning' | 'preview' | 'done' | 'error';
const requestId = () => crypto.randomUUID();

async function activeTab(): Promise<Browser.tabs.Tab & { id: number }> {
  let tabs = await browser.tabs.query({ currentWindow: true });
  if (!tabs.some((item) => item.url?.startsWith('http'))) tabs = await browser.tabs.query({});
  const tab = tabs.find((item) => item.active && item.url?.startsWith('http'))
    ?? tabs.filter((item) => item.url?.startsWith('http')).sort((left, right) => (right.lastAccessed ?? 0) - (left.lastAccessed ?? 0))[0];
  if (!tab?.id || !tab.url?.startsWith('http')) throw new Error('当前页面不支持扩展填充');
  return tab as Browser.tabs.Tab & { id: number };
}

async function sendToTab<T>(tabId: number, message: object): Promise<T> {
  try { const response: unknown = await browser.tabs.sendMessage(tabId, message); return response as T; }
  catch {
    await browser.scripting.executeScript({ target: { tabId }, files: ['/content-scripts/content.js'] });
    await browser.scripting.insertCSS({ target: { tabId }, files: ['/content-scripts/content.css'] });
    const response: unknown = await browser.tabs.sendMessage(tabId, message); return response as T;
  }
}

export function App() {
  const [status, setStatus] = useState<Status>('idle');
  const [matches, setMatches] = useState<FieldMatch[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [fieldCount, setFieldCount] = useState(0);
  const [diagnostics, setDiagnostics] = useState<FieldDiagnostic[]>([]);
  const [message, setMessage] = useState('');
  const [groups, setGroups] = useState<PageRecordGroup[]>([]);
  const [recordOptions, setRecordOptions] = useState<{ work: WorkExperience[]; project: ProjectExperience[] }>({ work: [], project: [] });
  const [groupSelections, setGroupSelections] = useState<Record<string, string>>({});
  const [confirmedRiskFields, setConfirmedRiskFields] = useState<Set<string>>(new Set());

  async function scan() {
    setStatus('scanning'); setMessage('');
    try {
      const tab = await activeTab();
      const scanId = requestId();
      const scanResult = await sendToTab<{ fields: FieldDescriptor[] }>(tab.id, { type: 'SCAN_PAGE', requestId: scanId });
      const response: unknown = await browser.runtime.sendMessage({ type: 'MATCH_FIELDS', requestId: requestId(), fields: scanResult.fields });
      const matchResult = response as { matches: FieldMatch[]; diagnostics: FieldDiagnostic[]; recordOptions: { work: WorkExperience[]; project: ProjectExperience[] } };
      const grouped = new Map<string, PageRecordGroup>();
      for (const field of scanResult.fields) {
        if (!field.groupId || !field.recordKind || !field.fieldRole || !field.requiredDatePrecision) continue;
        const existing = grouped.get(field.groupId) ?? { adapterId: field.recordKind === 'work' ? 'ant-day-work-history' : 'phoenix-month-project-history', groupId: field.groupId, recordKind: field.recordKind, datePrecision: field.requiredDatePrecision, fields: [], status: field.groupId.endsWith('ambiguous') ? 'ambiguous-group' : 'ready', autoFillEligible: !field.groupId.endsWith('ambiguous') } satisfies PageRecordGroup;
        existing.fields.push(field as RecordGroupField); grouped.set(field.groupId, existing);
      }
      const nextGroups = [...grouped.values()];
      const nextSelections: Record<string, string> = {};
      for (const group of nextGroups) { const sameKind = nextGroups.filter((item) => item.recordKind === group.recordKind); const options = matchResult.recordOptions[group.recordKind]; if (sameKind.length === 1 && options.length === 1 && group.autoFillEligible) nextSelections[group.groupId] = options[0]!.id; }
      setFieldCount(scanResult.fields.length); setMatches(matchResult.matches);
      setDiagnostics(matchResult.diagnostics);
      setGroups(nextGroups); setRecordOptions(matchResult.recordOptions); setGroupSelections(nextSelections); setConfirmedRiskFields(new Set());
      setSelected(new Set(matchResult.matches.filter((item) => item.riskLevel === 'normal' && item.confidence >= 0.88).map((item) => item.elementId)));
      setStatus('preview');
    } catch (error) { setMessage(error instanceof Error ? error.message : '扫描失败'); setStatus('error'); }
  }

  async function fill() {
    const tab = await activeTab();
    const chosen = matches.filter((item) => selected.has(item.elementId));
    let succeeded = 0; let failed = 0;
    if (chosen.length) { const result = await sendToTab<{ summary: { succeeded: number; failed: number; skipped: number } }>(tab.id, { type: 'FILL_FIELDS', requestId: requestId(), matches: chosen }); succeeded += result.summary.succeeded; failed += result.summary.failed; }
    for (const group of groups) {
      const selectedId = groupSelections[group.groupId]; if (!selectedId) continue;
      const record = recordOptions[group.recordKind].find((item) => item.id === selectedId); if (!record) continue;
      const confirmed = ['annualSalary', 'leavingReason'].filter((role) => confirmedRiskFields.has(`${group.groupId}:${role}`));
      const result = await sendToTab<{ results: Array<{ status: string }> }>(tab.id, { type: 'FILL_RECORD_GROUP', requestId: requestId(), groupId: group.groupId, recordKind: group.recordKind, record, fields: group.fields, adapterId: group.adapterId, datePrecision: group.datePrecision, confirmedRiskFields: confirmed });
      succeeded += result.results.filter((item) => item.status === 'success').length; failed += result.results.filter((item) => item.status === 'fill-failed').length;
    }
    setMessage(`成功填写 ${succeeded} 项，失败 ${failed} 项`); setStatus('done');
  }

  async function undo() {
    const tab = await activeTab();
    const result = await sendToTab<{ restored: number }>(tab.id, { type: 'UNDO_FILL', requestId: requestId() });
    setMessage(`已恢复 ${result.restored} 个字段`);
  }

  const high = matches.filter((item) => item.confidence >= 0.88 && item.riskLevel === 'normal').length;
  const review = matches.filter((item) => item.confidence < 0.88 || item.riskLevel !== 'normal').length;
  const unsupported = diagnostics.filter((item) => item.status === 'unsupported-control');
  const canFill = selected.size > 0 || Object.values(groupSelections).some(Boolean);
  return <main>
    <header><div><strong>网申填表助手</strong><small>数据仅保存在本机</small></div><button className="icon" title="资料设置" onClick={() => void browser.runtime.openOptionsPage()}><Settings2 /></button></header>
    {status === 'idle' && <section className="empty"><ScanSearch /><p>主动扫描当前网申页面</p><button className="primary" onClick={() => void scan()}><ScanSearch />扫描当前页面</button></section>}
    {status === 'scanning' && <p className="notice">正在识别页面字段…</p>}
    {(status === 'preview' || status === 'done') && <>
      <div className="stats"><span><b>{fieldCount}</b>检测字段</span><span><b>{high}</b>高置信度</span><span><b>{review}</b>需确认</span></div>
      <div className="matches">{matches.map((match) => <label className="match" key={match.elementId}>
        <input type="checkbox" disabled={match.riskLevel !== 'normal'} checked={selected.has(match.elementId)} onChange={(event) => setSelected((before) => { const next = new Set(before); if (event.target.checked) next.add(match.elementId); else next.delete(match.elementId); return next; })} />
        <span><strong>{match.profileField}</strong><small>{match.riskLevel === 'sensitive' ? '敏感字段，默认不填写' : `${Math.round(match.confidence * 100)}% · ${match.reasons[0] ?? '规则匹配'}`}</small></span>
      </label>)}</div>
      {groups.length > 0 && <section className="record-groups"><h2>经历记录</h2>{groups.map((group, index) => { const options = recordOptions[group.recordKind]; const selectedRecord = options.find((item) => item.id === groupSelections[group.groupId]); const dateValues = selectedRecord ? [selectedRecord.startDate, selectedRecord.endDate].filter(Boolean) : []; const needsDay = group.datePrecision === 'day' && dateValues.some((item) => item?.precision === 'month'); return <article className="record-group" key={group.groupId}><strong>{group.recordKind === 'work' ? `工作履历区域 ${index + 1}` : `项目经历区域 ${index + 1}`}</strong><small>页面日期精度：{group.datePrecision === 'day' ? '年月日' : '年月'}</small><label><span>选择本地{group.recordKind === 'work' ? '工作经历' : '项目'}</span><select disabled={!group.autoFillEligible} value={groupSelections[group.groupId] ?? ''} onChange={(event) => setGroupSelections((before) => ({ ...before, [group.groupId]: event.target.value }))}><option value="">请选择</option>{options.map((item) => <option key={item.id} value={item.id}>{group.recordKind === 'work' ? (item as WorkExperience).companyName : (item as ProjectExperience).projectName}</option>)}</select></label>{needsDay && <p className="warning">本地日期仅精确到月，请补充具体日期后再填充。</p>}{group.recordKind === 'work' && ['annualSalary', 'leavingReason'].map((role) => group.fields.some((field) => field.fieldRole === role) && <label className="risk-confirm" key={role}><input type="checkbox" checked={confirmedRiskFields.has(`${group.groupId}:${role}`)} onChange={(event) => setConfirmedRiskFields((before) => { const next = new Set(before); const key = `${group.groupId}:${role}`; if (event.target.checked) next.add(key); else next.delete(key); return next; })} />确认填充{role === 'annualSalary' ? '职位年薪' : '离职原因'}</label>)}</article>; })}</section>}
      {unsupported.length > 0 && <section className="unsupported-list"><h2>暂不支持</h2>{unsupported.map((item) => <p className="unsupported" key={item.elementId}>{`${item.labelText ?? '未命名控件'}：${item.message ?? '当前版本暂不支持该控件。'}`}</p>)}</section>}
      <div className="actions"><button className="primary" disabled={!canFill} onClick={() => void fill()}><WandSparkles />填充已选择字段</button><button title="重新扫描" onClick={() => void scan()}><RefreshCw /></button><button onClick={() => void undo()}><RotateCcw />撤销</button></div>
    </>}
    {message && <p className={status === 'error' ? 'error' : 'notice'}>{message}</p>}
    {status === 'error' && <button onClick={() => void scan()}>重新扫描</button>}
  </main>;
}
