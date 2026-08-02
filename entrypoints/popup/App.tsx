import { Bug, Download, RefreshCw, RotateCcw, ScanSearch, Settings2, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import type { PageRecordGroup } from '../../src/browser/adapters/experience-groups';
import type { PageScanResult } from '../../src/browser/scanner/page-scanner';
import type { FieldDiagnostic, FieldMatch } from '../../src/domain/fields/field.types';
import type { ProjectExperience, WorkExperience } from '../../src/domain/profile/profile.schema';
import type { RecordFillTrace } from '../../src/domain/records/fill-trace';
import type { RecordFieldFillResult } from '../../src/domain/records/record-fill';

type Status = 'idle' | 'scanning' | 'preview' | 'done' | 'error';
type GroupOutcome = { groupId: string; results: RecordFieldFillResult[]; trace: RecordFillTrace };
const requestId = () => crypto.randomUUID();

async function activeTab(): Promise<Browser.tabs.Tab & { id: number }> {
  let tabs = await browser.tabs.query({ currentWindow: true });
  if (!tabs.some((item) => item.url?.startsWith('http'))) tabs = await browser.tabs.query({});
  const tab = tabs.find((item) => item.active && item.url?.startsWith('http'))
    ?? tabs.filter((item) => item.url?.startsWith('http')).sort((left, right) => (right.lastAccessed ?? 0) - (left.lastAccessed ?? 0))[0];
  if (!tab?.id || !tab.url?.startsWith('http')) throw new Error('当前页面不支持扩展填充。');
  return { ...tab, id: tab.id };
}

async function sendToTab<T>(tabId: number, message: object): Promise<T> {
  try { return await browser.tabs.sendMessage(tabId, message); }
  catch {
    await browser.scripting.executeScript({ target: { tabId }, files: ['/content-scripts/content.js'] });
    await browser.scripting.insertCSS({ target: { tabId }, files: ['/content-scripts/content.css'] });
    return await browser.tabs.sendMessage(tabId, message);
  }
}

function resultCategory(status: RecordFieldFillResult['status']): 'success' | 'needs' | 'unsupported' | 'location' | 'interaction' | 'skipped' {
  if (status === 'success') return 'success';
  if (status === 'needs-date-day') return 'needs';
  if (status === 'unsupported-control') return 'unsupported';
  if (status === 'group-not-found' || status === 'control-not-found') return 'location';
  if (status === 'skipped') return 'skipped';
  return 'interaction';
}

const statusLabel: Record<RecordFieldFillResult['status'], string> = {
  success: '成功',
  'fill-failed': '交互失败',
  skipped: '已跳过',
  'needs-date-day': '需要补充资料',
  'unsupported-control': '暂不支持',
  'group-not-found': '分组定位失败',
  'control-not-found': '控件定位失败',
  'panel-not-opened': '日期面板未打开',
  'panel-not-associated': '日期面板关联失败',
  'navigation-failed': '日期导航失败',
  'option-not-found': '日期选项未找到',
  'verification-failed': '日期验证失败',
};

export function App() {
  const [status, setStatus] = useState<Status>('idle');
  const [matches, setMatches] = useState<FieldMatch[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [diagnostics, setDiagnostics] = useState<FieldDiagnostic[]>([]);
  const [scanResult, setScanResult] = useState<PageScanResult>();
  const [message, setMessage] = useState('');
  const [recordOptions, setRecordOptions] = useState<{ work: WorkExperience[]; project: ProjectExperience[] }>({ work: [], project: [] });
  const [groupSelections, setGroupSelections] = useState<Record<string, string>>({});
  const [confirmedRiskFields, setConfirmedRiskFields] = useState<Set<string>>(new Set());
  const [outcomes, setOutcomes] = useState<GroupOutcome[]>([]);
  const [diagnosticMode, setDiagnosticMode] = useState(false);

  async function scan() {
    setStatus('scanning'); setMessage(''); setOutcomes([]);
    try {
      const tab = await activeTab();
      const page = await sendToTab<PageScanResult>(tab.id, { type: 'SCAN_PAGE', requestId: requestId() });
      const response: {
        matches: FieldMatch[];
        diagnostics: FieldDiagnostic[];
        recordOptions: { work: WorkExperience[]; project: ProjectExperience[] };
      } = await browser.runtime.sendMessage({ type: 'MATCH_FIELDS', requestId: requestId(), fields: page.fields });
      const nextSelections: Record<string, string> = {};
      for (const group of page.recordGroups) {
        const sameKind = page.recordGroups.filter((item) => item.recordKind === group.recordKind);
        const options = response.recordOptions[group.recordKind];
        if (sameKind.length === 1 && options.length === 1 && group.autoFillEligible) nextSelections[group.groupId] = options[0]!.id;
      }
      setScanResult(page); setMatches(response.matches); setDiagnostics(response.diagnostics);
      setRecordOptions(response.recordOptions); setGroupSelections(nextSelections); setConfirmedRiskFields(new Set());
      setSelected(new Set(response.matches.filter((item) => item.riskLevel === 'normal' && item.confidence >= 0.88).map((item) => item.elementId)));
      setStatus('preview');
    } catch (error) { setMessage(error instanceof Error ? error.message : '扫描失败'); setStatus('error'); }
  }

  async function fill() {
    const tab = await activeTab();
    const chosen = matches.filter((item) => selected.has(item.elementId));
    let ordinarySucceeded = 0; let ordinaryFailed = 0;
    if (chosen.length) {
      const response = await sendToTab<{ summary: { succeeded: number; failed: number } }>(tab.id, { type: 'FILL_FIELDS', requestId: requestId(), matches: chosen });
      ordinarySucceeded = response.summary.succeeded; ordinaryFailed = response.summary.failed;
    }
    const nextOutcomes: GroupOutcome[] = [];
    for (const group of scanResult?.recordGroups ?? []) {
      const selectedId = groupSelections[group.groupId]; if (!selectedId) continue;
      const record = recordOptions[group.recordKind].find((item) => item.id === selectedId); if (!record) continue;
      const confirmed = ['annualSalary', 'leavingReason'].filter((role) => confirmedRiskFields.has(`${group.groupId}:${role}`));
      const response = await sendToTab<{ results: RecordFieldFillResult[]; trace: RecordFillTrace }>(tab.id, {
        type: 'FILL_RECORD_GROUP', requestId: requestId(), group, recordKind: group.recordKind, record, confirmedRiskFields: confirmed,
      });
      nextOutcomes.push({ groupId: group.groupId, results: response.results, trace: response.trace });
    }
    setOutcomes(nextOutcomes);
    const groupSucceeded = nextOutcomes.flatMap((item) => item.results).filter((item) => item.status === 'success').length;
    const groupFailed = nextOutcomes.flatMap((item) => item.results).filter((item) => !['success', 'skipped'].includes(item.status)).length;
    setMessage(`成功 ${ordinarySucceeded + groupSucceeded} 项，需处理 ${ordinaryFailed + groupFailed} 项。`); setStatus('done');
  }

  async function undo() {
    const tab = await activeTab();
    const result = await sendToTab<{ restored: number }>(tab.id, { type: 'UNDO_FILL', requestId: requestId() });
    setMessage(`已恢复 ${result.restored} 个字段。`);
  }

  function exportDiagnostics() {
    if (!scanResult) return;
    const safe = {
      exportedAt: new Date().toISOString(), scanId: scanResult.scanId, documentVersion: scanResult.documentVersion,
      detectedProfiles: scanResult.detectedProfiles,
      sectionCount: new Set(scanResult.recordGroups.map((group) => group.adapterId)).size,
      groups: scanResult.recordGroups.map(({ groupId, adapterId, recordKind, datePrecision, groupLocator, fields, status: groupStatus, reasons }) => ({
        groupId, adapterId, recordKind, datePrecision, groupLocator, status: groupStatus, reasons,
        fields: fields.map(({ fieldRole, labelText, controlKind, locator, status: fieldStatus, unsupportedReason }) => ({ fieldRole, labelText, controlKind, locator, status: fieldStatus, unsupportedReason })),
      })),
      outcomes,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(safe, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `apply-autofill-diagnostics-${scanResult.scanId}.json`; link.click(); URL.revokeObjectURL(url);
  }

  const groups: PageRecordGroup[] = scanResult?.recordGroups ?? [];
  const high = matches.filter((item) => item.confidence >= 0.88 && item.riskLevel === 'normal').length;
  const review = matches.filter((item) => item.confidence < 0.88 || item.riskLevel !== 'normal').length;
  const unsupported = diagnostics.filter((item) => item.status === 'unsupported-control');
  const allResults = outcomes.flatMap((item) => item.results);
  const counts = ['success', 'needs', 'unsupported', 'location', 'interaction', 'skipped'].map((category) => allResults.filter((item) => resultCategory(item.status) === category).length);
  const canFill = selected.size > 0 || Object.values(groupSelections).some(Boolean);

  return <main>
    <header><div><strong>网申填表助手</strong><small>数据仅保存在本机</small></div><button className="icon" title="资料设置" onClick={() => void browser.runtime.openOptionsPage()}><Settings2 /></button></header>
    {status === 'idle' && <section className="empty"><ScanSearch /><p>主动扫描当前网申页面</p><button className="primary" onClick={() => void scan()}><ScanSearch />扫描当前页面</button></section>}
    {status === 'scanning' && <p className="notice">正在识别页面字段...</p>}
    {(status === 'preview' || status === 'done') && <>
      <div className="stats"><span><b>{scanResult?.fields.length ?? 0}</b>检测字段</span><span><b>{high}</b>高置信度</span><span><b>{review}</b>需确认</span></div>
      <div className="matches">{matches.map((match) => <label className="match" key={match.elementId}>
        <input type="checkbox" disabled={match.riskLevel !== 'normal'} checked={selected.has(match.elementId)} onChange={(event) => setSelected((before) => { const next = new Set(before); if (event.target.checked) next.add(match.elementId); else next.delete(match.elementId); return next; })} />
        <span><strong>{match.profileField}</strong><small>{match.riskLevel === 'sensitive' ? '敏感字段，默认不填写' : `${Math.round(match.confidence * 100)}% · ${match.reasons[0] ?? '规则匹配'}`}</small></span>
      </label>)}</div>
      {groups.length > 0 && <section className="record-groups"><h2>经历记录</h2>{groups.map((group, index) => {
        const options = recordOptions[group.recordKind]; const selectedRecord = options.find((item) => item.id === groupSelections[group.groupId]);
        const dateValues = selectedRecord ? [selectedRecord.startDate, selectedRecord.endDate].filter(Boolean) : [];
        const needsDay = group.datePrecision === 'day' && dateValues.some((item) => item?.precision === 'month');
        return <article className="record-group" key={group.groupId}><strong>{group.recordKind === 'work' ? `工作履历区域 ${index + 1}` : `项目经历区域 ${index + 1}`}</strong><small>页面日期精度：{group.datePrecision === 'day' ? '年月日' : '年月'}</small><label><span>选择本地{group.recordKind === 'work' ? '工作经历' : '项目'}</span><select disabled={!group.autoFillEligible} value={groupSelections[group.groupId] ?? ''} onChange={(event) => setGroupSelections((before) => ({ ...before, [group.groupId]: event.target.value }))}><option value="">请选择</option>{options.map((item) => <option key={item.id} value={item.id}>{group.recordKind === 'work' ? (item as WorkExperience).companyName : (item as ProjectExperience).projectName}</option>)}</select></label>{needsDay && <p className="warning">本地日期仅精确到月，请补充具体日期后再填充。</p>}{group.recordKind === 'work' && ['annualSalary', 'leavingReason'].map((role) => group.fields.some((field) => field.fieldRole === role) && <label className="risk-confirm" key={role}><input type="checkbox" checked={confirmedRiskFields.has(`${group.groupId}:${role}`)} onChange={(event) => setConfirmedRiskFields((before) => { const next = new Set(before); const key = `${group.groupId}:${role}`; if (event.target.checked) next.add(key); else next.delete(key); return next; })} />确认填充{role === 'annualSalary' ? '职位年薪' : '离职原因'}</label>)}</article>;
      })}</section>}
      {unsupported.length > 0 && <section className="unsupported-list"><h2>暂不支持</h2>{unsupported.map((item) => <p className="unsupported" key={item.elementId}>{item.labelText ?? '未命名控件'}：{item.message ?? '当前版本暂不支持该控件。'}</p>)}</section>}
      {allResults.length > 0 && <section className="fill-results"><h2>逐字段结果</h2><div className="result-stats"><span>成功 {counts[0]}</span><span>需补资料 {counts[1]}</span><span>暂不支持 {counts[2]}</span><span>定位失败 {counts[3]}</span><span>交互失败 {counts[4]}</span><span>已跳过 {counts[5]}</span></div>{outcomes.map((outcome) => <div key={outcome.groupId}>{outcome.results.map((item) => <p key={`${outcome.groupId}:${item.fieldRole}`}><strong>{item.fieldRole}：{statusLabel[item.status]}</strong>{item.message && <small>{item.message}</small>}</p>)}</div>)}</section>}
      <label className="diagnostic-toggle"><input type="checkbox" checked={diagnosticMode} onChange={(event) => setDiagnosticMode(event.target.checked)} /><Bug />开启本次页面诊断</label>
      {diagnosticMode && scanResult && <section className="diagnostics"><p>Profile：{scanResult.detectedProfiles.map((item) => `${item.profileId} (${Math.round(item.confidence * 100)}%)`).join('，') || '未检测到'}</p><p>Section：{new Set(groups.map((group) => group.adapterId)).size}，Group：{groups.length}</p>{groups.map((group) => <details key={group.groupId}><summary>{group.groupId} · {group.adapterId}</summary><pre>{JSON.stringify({ groupLocator: group.groupLocator, fields: group.fields.map((field) => ({ role: field.fieldRole, label: field.labelText, controlKind: field.controlKind, locator: field.locator })), trace: outcomes.find((item) => item.groupId === group.groupId)?.trace }, null, 2)}</pre></details>)}</section>}
      <div className="actions"><button className="primary" disabled={!canFill} onClick={() => void fill()}><WandSparkles />填充已选择字段</button><button title="重新扫描" onClick={() => void scan()}><RefreshCw /></button><button title="导出本次诊断" disabled={!scanResult} onClick={exportDiagnostics}><Download /></button><button onClick={() => void undo()}><RotateCcw />撤销</button></div>
    </>}
    {message && <p className={status === 'error' ? 'error' : 'notice'}>{message}</p>}
    {status === 'error' && <button onClick={() => void scan()}>重新扫描</button>}
  </main>;
}
