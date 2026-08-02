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
  return `<!doctype html><html lang="zh-CN"><body><form>${group}<button type="button" id="save">保存</button><button type="submit">提交</button></form><script>
  window.submitCount=0;window.saveCount=0;window.addCount=0;
  document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();window.submitCount++});document.querySelector('#save').addEventListener('click',()=>window.saveCount++);document.querySelector('.add-more-btn').addEventListener('click',()=>window.addCount++);
  for(const input of document.querySelectorAll('.ant-calendar-picker-input'))input.addEventListener('click',()=>{document.querySelectorAll('.ant-calendar-picker-container').forEach(x=>x.remove());let year=2026,month=8;const layer=document.createElement('div');layer.className='ant-calendar-picker-container';const render=()=>{const days=[{y:month===1?year-1:year,m:month===1?12:month-1,d:15},{y:year,m:month,d:15},{y:month===12?year+1:year,m:month===12?1:month+1,d:15},{y:year,m:month,d:28}];layer.innerHTML='<input class="ant-calendar-input" placeholder="'+input.placeholder+'"><div class="ant-calendar-date-panel"><a class="ant-calendar-prev-year-btn"></a><a class="ant-calendar-prev-month-btn"></a><a class="ant-calendar-year-select">'+year+'年</a><a class="ant-calendar-month-select">'+month+'月</a><a class="ant-calendar-next-month-btn"></a><a class="ant-calendar-next-year-btn"></a><table><tr>'+days.map(x=>'<td role="gridcell" title="'+x.y+'年'+x.m+'月'+x.d+'日"><span aria-disabled="false">'+x.d+'</span></td>').join('')+'</tr></table></div>';layer.querySelector('.ant-calendar-prev-year-btn').onclick=()=>{year--;render()};layer.querySelector('.ant-calendar-next-year-btn').onclick=()=>{year++;render()};layer.querySelector('.ant-calendar-prev-month-btn').onclick=()=>{month--;if(!month){month=12;year--}render()};layer.querySelector('.ant-calendar-next-month-btn').onclick=()=>{month++;if(month===13){month=1;year++}render()};for(const cell of layer.querySelectorAll('td'))cell.onclick=()=>{const m=cell.title.match(/(\\d+)年(\\d+)月(\\d+)日/);input.value=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');layer.remove()}};render();document.body.append(layer)});
  </script></body></html>`;
}

function phoenixProjectPage(group: string): string {
  const groups = group.replace('data-record="project"', 'data-record="project-a"') + group.replace('data-record="project"', 'data-record="project-b"');
  return `<!doctype html><html lang="zh-CN"><body><form>${groups}<button type="button" id="save">保存</button><button type="submit">提交</button></form><script>
  window.submitCount=0;window.saveCount=0;window.addCount=0;document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();window.submitCount++});document.querySelector('#save').onclick=()=>window.saveCount++;for(const button of document.querySelectorAll('.project-add-button'))button.onclick=()=>window.addCount++;
  for(const form of document.querySelectorAll('.form')){const selects=form.querySelectorAll('.phoenix-select');for(const control of selects)control.addEventListener('click',()=>{if(control.classList.contains('phoenix-select--disabled'))return;document.querySelectorAll('.common-unmodeled-layer').forEach(x=>x.remove());let year=2026;const layer=document.createElement('div');layer.className='common-unmodeled-layer';const render=()=>{layer.innerHTML='<div class="phoenix-date-picker"><div class="phoenix-calendar-month-panel"><button class="phoenix-calendar-prev-year-btn"></button><span class="phoenix-calendar-month-panel-year-select-content">'+year+'年</span><button class="phoenix-calendar-next-year-btn"></button><button class="phoenix-calendar-month-panel-month">1月</button><button class="phoenix-calendar-month-panel-month">8月</button><button class="phoenix-calendar-month-panel-month">12月</button></div></div>';layer.querySelector('.phoenix-calendar-prev-year-btn').onclick=()=>{year--;render()};layer.querySelector('.phoenix-calendar-next-year-btn').onclick=()=>{year++;render()};for(const month of layer.querySelectorAll('.phoenix-calendar-month-panel-month'))month.onclick=()=>{const value=year+'-'+month.textContent.replace('月','').padStart(2,'0');control.querySelector('.phoenix-select__calcEle').textContent=value;layer.remove()}};render();document.body.append(layer)});const checkbox=form.querySelector('.phoenix-checkbox');checkbox.addEventListener('click',()=>{const visual=checkbox.querySelector('.phoenix-checkbox__realInput');const end=selects[1];const enabled=!visual.classList.contains('phoenix-checkbox__realInput--checked');visual.classList.toggle('phoenix-checkbox__realInput--checked',enabled);checkbox.querySelector('input').checked=enabled;end.classList.toggle('phoenix-select--disabled',enabled);end.querySelector('input').disabled=enabled})}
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
  await expect(popup.getByText('工作履历区域 1')).toBeVisible(); await expect(popup.getByText('页面日期精度：年月日')).toBeVisible();
  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  await expect(application.getByPlaceholder('请选择开始时间')).toHaveValue('2025-08-15'); await expect(application.getByPlaceholder('请选择结束时间')).toHaveValue('2026-08-28');
  await expect(application.getByPlaceholder('请填写企业名称')).toHaveValue('示例科技');
  expect(await application.evaluate(() => [window.submitCount, window.saveCount, window.addCount])).toEqual([0, 0, 0]);
});

test('keeps two sampled Phoenix month project groups isolated and handles current state', async () => {
  const options = await context.newPage(); await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.evaluate(() => browser.storage.local.clear()); await options.reload();
  const projectSection = options.getByRole('heading', { name: '项目经历' }).locator('..');
  await projectSection.getByRole('button', { name: '添加项目' }).click(); await projectSection.getByRole('button', { name: '添加项目' }).click();
  const projects = options.locator('article.record');
  const first = projects.nth((await projects.count()) - 2); const second = projects.nth((await projects.count()) - 1);
  await first.getByLabel('项目名称').fill('示例项目甲'); await first.getByLabel('开始日期', { exact: true }).fill('2025-01'); await first.getByLabel('结束日期', { exact: true }).fill('2026-08');
  await second.getByLabel('项目名称').fill('示例项目乙'); await second.getByLabel('开始日期', { exact: true }).fill('2024-08'); await second.getByLabel('至今').check();
  await options.getByRole('button', { name: '保存资料' }).click(); await expect(options.getByText('资料已保存在本机')).toBeVisible();
  const application = await context.newPage(); await application.goto(phoenixProjectFixtureUrl); await triggerExtensionAction(application);
  const popup = await context.newPage(); await popup.goto(`chrome-extension://${extensionId}/popup.html`); await application.bringToFront(); await popup.getByRole('button', { name: '扫描当前页面' }).click();
  await expect(popup.getByText('项目经历区域 1')).toBeVisible(); await expect(popup.getByText('项目经历区域 2')).toBeVisible();
  const selectors = popup.locator('.record-group select'); await selectors.nth(0).selectOption({ label: '示例项目甲' }); await selectors.nth(1).selectOption({ label: '示例项目乙' });
  await popup.getByRole('button', { name: '填充已选择字段' }).click();
  const forms = application.locator('.form'); await expect(forms.nth(0).locator('.phoenix-input__input')).toHaveValue('示例项目甲'); await expect(forms.nth(1).locator('.phoenix-input__input')).toHaveValue('示例项目乙');
  await expect(forms.nth(0).locator('.phoenix-select').nth(0).locator('.phoenix-select__calcEle')).toHaveText('2025-01'); await expect(forms.nth(0).locator('.phoenix-select').nth(1).locator('.phoenix-select__calcEle')).toHaveText('2026-08');
  await expect(forms.nth(1).locator('.phoenix-select').nth(0).locator('.phoenix-select__calcEle')).toHaveText('2024-08'); await expect(forms.nth(1).locator('.phoenix-select').nth(1)).toHaveClass(/phoenix-select--disabled/);
  expect(await application.evaluate(() => [window.submitCount, window.saveCount, window.addCount])).toEqual([0, 0, 0]);
});

declare global {
  interface Window {
    submitCount: number;
    inputCount: number;
    saveCount: number;
    addCount: number;
  }
}
