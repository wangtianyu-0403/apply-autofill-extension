import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';

let context: BrowserContext;
let extensionId: string;
let server: Server;
let fixtureUrl: string;
let realWorldFixtureUrl: string;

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
  const realWorldFixture = `<!doctype html><html lang="zh-CN"><body><form>${realWorldParts.join('')}<button type="submit">提交申请</button></form></body></html>`;
  server = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(request.url?.includes('real-world-form') ? realWorldFixture : fixture);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Fixture server failed to start');
  fixtureUrl = `http://127.0.0.1:${address.port}/basic-form.html`;
  realWorldFixtureUrl = `http://127.0.0.1:${address.port}/real-world-form.html`;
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

declare global {
  interface Window {
    submitCount: number;
    inputCount: number;
  }
}
