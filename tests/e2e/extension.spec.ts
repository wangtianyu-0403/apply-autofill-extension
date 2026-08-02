import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';

let context: BrowserContext;
let extensionId: string;
let server: Server;
let fixtureUrl: string;
let realWorldFixtureUrl: string;
let antWorkFixtureUrl: string;
let phoenixProjectFixtureUrl: string;

function antWorkPage(group: string): string {
  return `<!doctype html><html lang="zh-CN"><head><style>.ant-calendar-picker-container{position:fixed;left:40px;top:180px;width:320px;height:220px;background:white}.ant-calendar-date-panel{width:300px;height:180px}</style></head><body><form>${group}<button type="button" id="save">保存</button><button type="button" id="clear">清空</button><button type="submit">提交</button></form><div id="other-ant-panel" class="ant-calendar-picker-container"><input class="ant-calendar-input" placeholder="其他日期"><div class="ant-calendar-date-panel"></div></div><div id="reused-ant-panel" class="ant-calendar-picker-container" hidden></div><script>
  window.submitCount=0;window.saveCount=0;window.addCount=0;window.deleteCount=0;window.clearCount=0;
  const form=document.querySelector('form'),panel=document.querySelector('#reused-ant-panel');let activeInput;
  form.addEventListener('submit',e=>{e.preventDefault();window.submitCount++});document.querySelector('#save').addEventListener('click',()=>window.saveCount++);document.querySelector('#clear').addEventListener('click',()=>window.clearCount++);document.querySelector('.add-more-btn').addEventListener('click',()=>window.addCount++);
  function renderPanel(year,month){const days=[{y:month===1?year-1:year,m:month===1?12:month-1,d:15},{y:year,m:month,d:15},{y:month===12?year+1:year,m:month===12?1:month+1,d:15},{y:year,m:month,d:28}];panel.innerHTML='<input class="ant-calendar-input" placeholder="'+activeInput.placeholder+'"><div class="ant-calendar-date-panel"><button type="button" class="ant-calendar-prev-year-btn"></button><button type="button" class="ant-calendar-prev-month-btn"></button><a class="ant-calendar-year-select">'+year+'年</a><a class="ant-calendar-month-select">'+month+'月</a><button type="button" class="ant-calendar-next-month-btn"></button><button type="button" class="ant-calendar-next-year-btn"></button><table><tr>'+days.map(x=>'<td role="gridcell" title="'+x.y+'年'+x.m+'月'+x.d+'日"><span class="ant-calendar-date" aria-disabled="false">'+x.d+'</span></td>').join('')+'</tr></table></div>';const nav=(selector,fn)=>panel.querySelector(selector).addEventListener('pointerdown',e=>{e.preventDefault();const next=fn(year,month);renderPanel(next[0],next[1])});nav('.ant-calendar-prev-year-btn',(y,m)=>[y-1,m]);nav('.ant-calendar-next-year-btn',(y,m)=>[y+1,m]);nav('.ant-calendar-prev-month-btn',(y,m)=>m===1?[y-1,12]:[y,m-1]);nav('.ant-calendar-next-month-btn',(y,m)=>m===12?[y+1,1]:[y,m+1]);for(const cell of panel.querySelectorAll('td'))cell.querySelector('.ant-calendar-date').addEventListener('pointerdown',e=>{e.preventDefault();const m=cell.title.match(/(\\d+)年(\\d+)月(\\d+)日/);activeInput.value=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');panel.hidden=true})}
  function bind(root=document){for(const input of root.querySelectorAll('.ant-calendar-picker-input'))input.addEventListener('pointerdown',()=>{activeInput=input;renderPanel(2026,8);panel.hidden=false});for(const input of root.querySelectorAll('.ant-input:not(.ant-calendar-picker-input),textarea'))input.addEventListener('change',()=>{const record=input.closest('.form-cell-inner');if(!record||record.dataset.rerendered)return;const values=new Map([...record.querySelectorAll('input,textarea')].map(x=>[x.placeholder,x.value]));const replacement=record.cloneNode(true);replacement.dataset.rerendered='true';replacement.querySelectorAll('[data-apply-autofill-id]').forEach(x=>x.removeAttribute('data-apply-autofill-id'));for(const x of replacement.querySelectorAll('input,textarea'))x.value=values.get(x.placeholder)||'';record.replaceWith(replacement);bind(replacement)})}bind();
  </script></body></html>`;
}

function phoenixProjectPage(group: string): string {
  return `<!doctype html><html lang="zh-CN"><head><style>.common-unmodeled-layer{position:fixed;left:420px;top:160px;width:280px;height:220px;background:white}.phoenix-calendar-month-panel{width:260px;height:180px}</style></head><body><form>${group}<button type="button" id="save">保存</button><button type="button" id="clear">清空</button><button type="submit">提交</button></form><div id="other-phoenix-panel" class="common-unmodeled-layer"><div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><span class="phoenix-calendar-month-panel-year-select-content">2020年</span></div></div></div><div id="reused-phoenix-panel" class="common-unmodeled-layer" hidden></div><script>
  window.submitCount=0;window.saveCount=0;window.addCount=0;window.deleteCount=0;window.clearCount=0;const pageForm=document.querySelector('form'),panel=document.querySelector('#reused-phoenix-panel');let activeControl;
  pageForm.addEventListener('submit',e=>{e.preventDefault();window.submitCount++});document.querySelector('#save').addEventListener('click',()=>window.saveCount++);document.querySelector('#clear').addEventListener('click',()=>window.clearCount++);document.querySelector('.project-add-button').addEventListener('click',()=>window.addCount++);for(const button of document.querySelectorAll('.delete-record'))button.addEventListener('click',()=>window.deleteCount++);
  function renderPanel(year){panel.innerHTML='<div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><button type="button" class="phoenix-calendar-prev-year-btn"></button><span class="phoenix-calendar-month-panel-year-select-content">'+year+'年</span><button type="button" class="phoenix-calendar-next-year-btn"></button><button type="button" class="phoenix-calendar-month-panel-month">1月</button><button type="button" class="phoenix-calendar-month-panel-month">8月</button><button type="button" class="phoenix-calendar-month-panel-month">12月</button></div></div>';panel.querySelector('.phoenix-calendar-prev-year-btn').addEventListener('pointerdown',e=>{e.preventDefault();renderPanel(year-1)});panel.querySelector('.phoenix-calendar-next-year-btn').addEventListener('pointerdown',e=>{e.preventDefault();renderPanel(year+1)});for(const month of panel.querySelectorAll('.phoenix-calendar-month-panel-month'))month.addEventListener('pointerdown',e=>{e.preventDefault();activeControl.querySelector('.phoenix-select__calcEle').textContent=year+'-'+month.textContent.replace('月','').padStart(2,'0');panel.hidden=true})}
  function bind(root=document){for(const control of root.querySelectorAll('.phoenix-select')){const content=control.querySelector('.phoenix-select__content');content.addEventListener('pointerdown',()=>{if(control.classList.contains('phoenix-select--disabled'))return;activeControl=control;renderPanel(2026);panel.hidden=false})}for(const checkbox of root.querySelectorAll('.phoenix-checkbox'))checkbox.addEventListener('pointerdown',()=>{const visual=checkbox.querySelector('.phoenix-checkbox__realInput'),record=checkbox.closest('.form'),end=record.querySelectorAll('.phoenix-select')[1],enabled=!visual.classList.contains('phoenix-checkbox__realInput--checked');visual.classList.toggle('phoenix-checkbox__realInput--checked',enabled);checkbox.querySelector('input').checked=enabled;end.classList.toggle('phoenix-select--disabled',enabled);end.querySelector('input').disabled=enabled});for(const input of root.querySelectorAll('.phoenix-input__input,textarea'))input.addEventListener('change',()=>{const record=input.closest('.form');if(!record||record.dataset.rerendered)return;const inputs=[...record.querySelectorAll('input,textarea')],values=inputs.map(x=>({value:x.value,checked:x.checked,disabled:x.disabled}));const texts=[...record.querySelectorAll('.phoenix-select__calcEle')].map(x=>x.textContent);const replacement=record.cloneNode(true);replacement.dataset.rerendered='true';replacement.querySelectorAll('[data-apply-autofill-id]').forEach(x=>x.removeAttribute('data-apply-autofill-id'));[...replacement.querySelectorAll('input,textarea')].forEach((x,i)=>Object.assign(x,values[i]));[...replacement.querySelectorAll('.phoenix-select__calcEle')].forEach((x,i)=>x.textContent=texts[i]);record.replaceWith(replacement);bind(replacement)})}bind();
  </script></body></html>`;
}

async function triggerExtensionAction(page: Page): Promise<void> {
  await page.bringToFront();
  const browser = context.browser();
  if (!browser) throw new Error('Chromium browser connection is unavailable');
  const cdp = await browser.newBrowserCDPSession();
  const targets = await cdp.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }] }) as { targetInfos: Array<{ targetId: string; type: string; url: string }> };
  const target = targets.targetInfos.find((candidate) => candidate.type === 'tab' && candidate.url === page.url());
  if (!target) throw new Error('Application tab target was not found');
  await cdp.send('Extensions.triggerAction', { id: extensionId, targetId: target.targetId });
  await cdp.detach();
}

test.beforeAll(async () => {
  const extensionPath = path.resolve('.output/chrome-mv3');
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  let worker = context.serviceWorkers()[0];
  worker ??= await context.waitForEvent('serviceworker');
  extensionId = new URL(worker.url()).host;
  const fixture = await readFile(path.resolve('tests/fixtures/basic-form.html'), 'utf8');
  const realWorldParts = await Promise.all(['ant-name-input', 'phoenix-email-input', 'ant-address-cascader-closed', 'phoenix-degree-select-closed'].map((name) => readFile(path.resolve(`tests/fixtures/real-world/${name}.html`), 'utf8')));
  const antWorkGroup = await readFile(path.resolve('tests/fixtures/real-world/enterprise-1/work-group.html'), 'utf8');
  const phoenixProjectGroup = await readFile(path.resolve('tests/fixtures/real-world/enterprise-2/project-group.html'), 'utf8');
  const realWorldFixture = `<!doctype html><html lang="zh-CN"><body><form>${realWorldParts.join('')}<button type="submit">提交申请</button></form></body></html>`;
  server = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(request.url?.includes('ant-work') ? antWorkPage(antWorkGroup) : request.url?.includes('phoenix-project') ? phoenixProjectPage(phoenixProjectGroup) : request.url?.includes('real-world-form') ? realWorldFixture : fixture);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Fixture server failed to start');
  fixtureUrl = `http://127.0.0.1:${address.port}/basic-form.html`;
  realWorldFixtureUrl = `http://127.0.0.1:${address.port}/real-world-form.html`;
  antWorkFixtureUrl = `http://127.0.0.1:${address.port}/ant-work.html`;
  phoenixProjectFixtureUrl = `http://127.0.0.1:${address.port}/phoenix-project.html`;
});

test.afterAll(async () => {
  await context.close();
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('loads the packaged options page', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByRole('heading', { name: '网申填表助手' })).toBeVisible();
  await expect(page.getByText('资料仅保存在浏览器扩展本地存储中。', { exact: false })).toBeVisible();
});

test('keeps manifest permissions minimal', async () => {
  const manifest = JSON.parse(await readFile(path.resolve('.output/chrome-mv3/manifest.json'), 'utf8')) as { permissions: string[]; host_permissions?: string[]; icons?: Record<string, string> };
  expect(manifest.permissions).toEqual(['storage', 'activeTab', 'scripting']);
  expect(manifest.host_permissions).toBeUndefined();
  expect(manifest.icons).toEqual({ '16': '/icon-16.png', '32': '/icon-32.png', '48': '/icon-48.png', '128': '/icon-128.png' });
});

test('runs the real popup scan, match, fill and undo flow without submitting or consenting', async () => {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.getByLabel('中文姓名').fill('测试用户');
  await options.getByLabel('手机号码').fill('13800001234');
  await options.getByLabel('电子邮箱').fill('beta.user@example.test');
  await options.getByRole('button', { name: '保存资料' }).click();
  await expect(options.getByText('资料已保存在本机')).toBeVisible();

  const application = await context.newPage();
  await application.goto(fixtureUrl);
  await application.evaluate(() => {
    Object.assign(window, { submitCount: 0, inputCount: 0 });
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault();
      window.submitCount++;
    });
    for (const input of document.querySelectorAll('input')) {
      input.addEventListener('input', () => window.inputCount++);
    }
  });

  await triggerExtensionAction(application);
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await application.bringToFront();
  await popup.getByRole('button', { name: '扫描当前页面' }).click();

  await expect(popup.getByText('personal.fullNameZh')).toBeVisible();
  await expect(popup.getByText('contact.mobile')).toBeVisible();
  await expect(popup.getByText('contact.email')).toBeVisible();
  const selected = popup.locator('.match input[type="checkbox"]:checked');
  await expect(selected).toHaveCount(3);

  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  await expect(application.locator('#name')).toHaveValue('测试用户');
  await expect(application.locator('#mobile')).toHaveValue('13800001234');
  await expect(application.locator('#email')).toHaveValue('beta.user@example.test');
  await expect(application.locator('#privacy')).not.toBeChecked();
  expect(await application.evaluate(() => window.submitCount)).toBe(0);

  await popup.getByRole('button', { name: '撤销' }).click();
  await expect(application.locator('#name')).toHaveValue('');
  await expect(application.locator('#mobile')).toHaveValue('');
  await expect(application.locator('#email')).toHaveValue('');

  await popup.getByTitle('重新扫描').click();
  await expect(popup.locator('.match input[type="checkbox"]:checked')).toHaveCount(3);
  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  expect(await application.evaluate(() => window.inputCount)).toBe(9);
  expect(await application.evaluate(() => window.submitCount)).toBe(0);
});

test('handles real-world Ant and Phoenix fields through the packaged Popup', async () => {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.getByLabel('中文姓名').fill('内测用户');
  await options.getByLabel('电子邮箱').fill('fixture.user@example.test');
  await options.getByRole('button', { name: '保存资料' }).click();
  await expect(options.getByText('资料已保存在本机')).toBeVisible();

  const application = await context.newPage();
  await application.goto(realWorldFixtureUrl);
  await application.evaluate(() => {
    window.submitCount = 0;
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault();
      window.submitCount++;
    });
  });
  const addressBefore = await application.locator('.ant-select-selection').textContent();
  const degreeBefore = await application.locator('.phoenix-select').textContent();

  await triggerExtensionAction(application);
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await application.bringToFront();
  await popup.getByRole('button', { name: '扫描当前页面' }).click();

  await expect(popup.getByText('personal.fullNameZh')).toBeVisible();
  await expect(popup.getByText('contact.email')).toBeVisible();
  await expect(popup.locator('.match input[type="checkbox"]:checked')).toHaveCount(2);
  await expect(popup.getByText('现家庭住址：已识别为级联地址选择器，当前缺少该控件的选项结构适配。')).toBeVisible();
  await expect(popup.getByText('最高学位：已识别为 Phoenix 自定义下拉框，当前版本暂不支持安全选择。')).toBeVisible();
  expect(await application.locator('[data-apply-autofill-id]').count()).toBe(4);
  expect(await application.locator('[data-apply-autofill-id]').evaluateAll((elements) => new Set(elements.map((element) => element.getAttribute('data-apply-autofill-id'))).size)).toBe(4);

  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  await expect(application.locator('input.ant-input')).toHaveValue('内测用户');
  await expect(application.locator('.phoenix-input__input')).toHaveValue('fixture.user@example.test');
  await expect(application.locator('.ant-select-selection')).toHaveText(addressBefore ?? '');
  await expect(application.locator('.phoenix-select')).toHaveText(degreeBefore ?? '');
  await expect(application.locator('.phoenix-select__input')).toHaveValue('');
  expect(await application.evaluate(() => window.submitCount)).toBe(0);

  await popup.getByRole('button', { name: '撤销' }).click();
  await expect(application.locator('input.ant-input')).toHaveValue('');
  await expect(application.locator('.phoenix-input__input')).toHaveValue('');
});

test('ships the runtime content script at the same path for Chrome and Edge', async () => {
  await expect(readFile(path.resolve('.output/chrome-mv3/content-scripts/content.js'))).resolves.toBeTruthy();
  await expect(readFile(path.resolve('.output/edge-mv3/content-scripts/content.js'))).resolves.toBeTruthy();
});

test('fills sampled Ant day-level work dates through the real Popup without action clicks', async () => {
  const options = await context.newPage(); await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.evaluate(() => browser.storage.local.clear()); await options.reload();
  await options.getByRole('button', { name: '添加经历' }).click();
  const work = options.locator('article.record').first();
  await work.getByLabel('企业名称').fill('示例科技'); await work.getByLabel('职位名称').fill('测试工程师');
  await work.locator('.date-editor').nth(0).locator('select').selectOption('day'); await work.locator('.date-editor').nth(0).locator('input').fill('2025-08-15');
  await work.locator('.date-editor').nth(1).locator('select').selectOption('day'); await work.locator('.date-editor').nth(1).locator('input').fill('2026-08-28');
  await options.getByRole('button', { name: '保存资料' }).click(); await expect(options.getByText('资料已保存在本机')).toBeVisible();
  const application = await context.newPage(); await application.goto(antWorkFixtureUrl); await triggerExtensionAction(application);
  const popup = await context.newPage(); await popup.goto(`chrome-extension://${extensionId}/popup.html`); await application.bringToFront(); await popup.getByRole('button', { name: '扫描当前页面' }).click();
  await expect(popup.getByText('工作履历区域 1')).toBeVisible(); await expect(popup.getByText('工作履历区域 2')).toBeVisible();
  await expect(popup.locator('.record-group')).toHaveCount(2); await expect(popup.getByText('页面日期精度：年月日')).toHaveCount(2);
  await popup.locator('.record-group select').nth(0).selectOption({ label: '示例科技' });
  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  const records = application.locator('.form-cell-inner');
  await expect(records.nth(0).getByPlaceholder('请选择开始时间')).toHaveValue('2025-08-15'); await expect(records.nth(0).getByPlaceholder('请选择结束时间')).toHaveValue('2026-08-28');
  await expect(records.nth(0).getByPlaceholder('请填写企业名称')).toHaveValue('示例科技'); await expect(records.nth(0).getByPlaceholder('请填写职位名称')).toHaveValue('测试工程师');
  await expect(records.nth(1).getByPlaceholder('请选择开始时间')).toHaveValue(''); await expect(records.nth(1).getByPlaceholder('请填写企业名称')).toHaveValue('');
  await expect(records.nth(0)).toHaveAttribute('data-rerendered', 'true'); expect(await records.nth(0).locator('[data-apply-autofill-id]').count()).toBe(0);
  await popup.getByLabel('开启本次页面诊断').check(); await expect(popup.getByText('ant-day-work-history', { exact: false }).first()).toBeVisible();
  await expect(popup.locator('.diagnostics')).toContainText('select-date'); await expect(popup.locator('.diagnostics')).toContainText('verify-value');
  const [download] = await Promise.all([popup.waitForEvent('download'), popup.getByTitle('导出本次诊断').click()]);
  const diagnosticPath = await download.path(); const diagnosticJson = diagnosticPath ? await readFile(diagnosticPath, 'utf8') : '';
  expect(diagnosticJson).toContain('2025-08-**'); expect(diagnosticJson).not.toContain('2025-08-15'); expect(diagnosticJson).not.toContain('示例科技');
  expect(await application.evaluate(() => [window.submitCount, window.saveCount, window.clearCount, window.addCount])).toEqual([0, 0, 0, 0]);
});

test('keeps two sampled Phoenix month project groups isolated and handles current state', async () => {
  const options = await context.newPage(); await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.evaluate(() => browser.storage.local.clear()); await options.reload();
  const projectSection = options.getByRole('heading', { name: '项目经历' }).locator('..');
  await projectSection.getByRole('button', { name: '添加项目' }).click(); await projectSection.getByRole('button', { name: '添加项目' }).click();
  const projects = options.locator('article.record');
  const first = projects.nth((await projects.count()) - 2); const second = projects.nth((await projects.count()) - 1);
  await first.getByLabel('项目名称').fill('示例项目甲'); await first.getByLabel('开始日期', { exact: true }).fill('2025-01'); await first.getByLabel('结束日期', { exact: true }).fill('2026-08'); await first.getByLabel('项目描述').fill('虚构项目描述甲'); await first.getByLabel('项目中职责').fill('虚构项目职责甲');
  await second.getByLabel('项目名称').fill('示例项目乙'); await second.getByLabel('开始日期', { exact: true }).fill('2024-08'); await second.getByLabel('至今').check(); await second.getByLabel('项目描述').fill('虚构项目描述乙'); await second.getByLabel('项目中职责').fill('虚构项目职责乙');
  await options.getByRole('button', { name: '保存资料' }).click(); await expect(options.getByText('资料已保存在本机')).toBeVisible();
  const application = await context.newPage(); await application.goto(phoenixProjectFixtureUrl); await triggerExtensionAction(application);
  const popup = await context.newPage(); await popup.goto(`chrome-extension://${extensionId}/popup.html`); await application.bringToFront(); await popup.getByRole('button', { name: '扫描当前页面' }).click();
  await expect(popup.getByText('项目经历区域 1')).toBeVisible(); await expect(popup.getByText('项目经历区域 2')).toBeVisible();
  await expect(popup.locator('.record-group')).toHaveCount(2);
  const selectors = popup.locator('.record-group select'); await selectors.nth(0).selectOption({ label: '示例项目甲' }); await selectors.nth(1).selectOption({ label: '示例项目乙' });
  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  const forms = application.locator('.form'); await expect(forms.nth(0).locator('.phoenix-input__input')).toHaveValue('示例项目甲'); await expect(forms.nth(1).locator('.phoenix-input__input')).toHaveValue('示例项目乙');
  await expect(forms.nth(0).locator('.phoenix-select').nth(0).locator('.phoenix-select__calcEle')).toHaveText('2025-01'); await expect(forms.nth(0).locator('.phoenix-select').nth(1).locator('.phoenix-select__calcEle')).toHaveText('2026-08');
  await expect(forms.nth(1).locator('.phoenix-select').nth(0).locator('.phoenix-select__calcEle')).toHaveText('2024-08'); await expect(forms.nth(1).locator('.phoenix-select').nth(1)).toHaveClass(/phoenix-select--disabled/);
  await expect(forms.nth(0).locator('textarea').nth(0)).toHaveValue('虚构项目描述甲'); await expect(forms.nth(0).locator('textarea').nth(1)).toHaveValue('虚构项目职责甲');
  await expect(forms.nth(1).locator('textarea').nth(0)).toHaveValue('虚构项目描述乙'); await expect(forms.nth(1).locator('textarea').nth(1)).toHaveValue('虚构项目职责乙');
  await expect(forms.nth(0)).toHaveAttribute('data-rerendered', 'true'); await expect(forms.nth(1)).toHaveAttribute('data-rerendered', 'true');
  await popup.getByLabel('开启本次页面诊断').check(); await expect(popup.getByText('phoenix-month-project-history', { exact: false }).first()).toBeVisible();
  await expect(popup.locator('.diagnostics details')).toHaveCount(2); await expect(popup.locator('.diagnostics')).toContainText('projectName'); await expect(popup.locator('.diagnostics')).toContainText('responsibilities');
  await popup.locator('.diagnostics summary').first().click();
  await popup.screenshot({ path: 'docs/audits/screenshots/enterprise2-group-diagnostics.png', fullPage: true });
  expect(await application.evaluate(() => [window.submitCount, window.saveCount, window.clearCount, window.addCount, window.deleteCount])).toEqual([0, 0, 0, 0, 0]);
});

declare global {
  interface Window {
    submitCount: number;
    inputCount: number;
    saveCount: number;
    addCount: number;
    deleteCount: number;
    clearCount: number;
  }
}
