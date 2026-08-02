import { Download, Save, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { UserProfile } from '../../src/domain/profile/profile.schema';
import { clearProfileData, getProfile, parseProfileImport, saveProfile } from '../../src/storage/profile.repository';

export function App() {
  const [profile, setProfile] = useState<UserProfile>(); const [notice, setNotice] = useState(''); const file = useRef<HTMLInputElement>(null);
  useEffect(() => { void getProfile().then(setProfile); }, []);
  const update = (group: 'personal' | 'contact' | 'jobPreference', key: string, value: string) => setProfile((before) => before ? { ...before, [group]: { ...before[group], [key]: value } } : before);
  async function persist() { if (!profile) return; await saveProfile(profile); setNotice('资料已保存在本机'); }
  function exportJson() { if (!profile) return; const url = URL.createObjectURL(new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'apply-autofill-profile.json'; anchor.click(); URL.revokeObjectURL(url); }
  async function importJson(selected?: File) { if (!selected) return; try { const imported = parseProfileImport(await selected.text()); await saveProfile(imported); setProfile(imported); setNotice('导入成功，原资料已自动备份'); } catch (error) { setNotice(error instanceof Error ? `导入失败：${error.message}` : '导入失败'); } }
  async function clearAll() { if (!confirm('确定清除扩展中的全部本地资料？')) return; await clearProfileData(); setProfile(await getProfile()); setNotice('本地资料已清除'); }
  if (!profile) return <main><p>正在读取本地资料…</p></main>;
  const fields = [
    ['personal', 'fullNameZh', '中文姓名', 'text'], ['personal', 'fullNameEn', '英文姓名', 'text'], ['contact', 'mobile', '手机号码', 'tel'], ['contact', 'email', '电子邮箱', 'email'], ['personal', 'birthday', '出生日期', 'date'], ['personal', 'currentCity', '现居城市', 'text'], ['jobPreference', 'desiredRole', '期望岗位', 'text'],
  ] as const;
  return <><header><div><h1>网申填表助手</h1><p>本地资料设置</p></div><button className="primary" onClick={() => void persist()}><Save />保存资料</button></header><main>
    <section><h2>基础资料</h2><div className="form-grid">{fields.map(([group, key, label, type]) => <label key={`${group}.${key}`}><span>{label}</span><input type={type} value={(profile[group] as Record<string, string | undefined>)[key] ?? ''} onChange={(event) => update(group, key, event.target.value)} /></label>)}</div></section>
    <section><h2>敏感字段</h2><p className="muted">身份证号、婚姻状况、政治面貌、户籍和薪资期望默认禁止自动填充。首版不允许在预览中启用。</p></section>
    <section><h2>数据管理</h2><div className="buttons"><button onClick={exportJson}><Download />导出 JSON</button><button onClick={() => file.current?.click()}><Upload />导入 JSON</button><button className="danger" onClick={() => void clearAll()}><Trash2 />清除全部数据</button><input ref={file} hidden type="file" accept="application/json,.json" onChange={(event) => void importJson(event.target.files?.[0])} /></div>{notice && <p className="notice">{notice}</p>}</section>
    <section><h2>隐私说明</h2><p className="muted">资料仅保存在浏览器扩展本地存储中。扩展不联网、不自动提交、不处理验证码或文件上传。</p></section>
  </main></>;
}
