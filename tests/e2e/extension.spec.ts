import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';

let context: BrowserContext;
let extensionId: string;
let server: Server;
let fixtureUrl: string;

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
  server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(fixture);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Fixture server failed to start');
  fixtureUrl = `http://127.0.0.1:${address.port}/basic-form.html`;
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

  await application.bringToFront();
  const browser = context.browser();
  if (!browser) throw new Error('Chromium browser connection is unavailable');
  const cdp = await browser.newBrowserCDPSession();
  const targets = await cdp.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }] }) as { targetInfos: Array<{ targetId: string; type: string; url: string }> };
  const applicationTarget = targets.targetInfos.find((target) => target.type === 'tab' && target.url === fixtureUrl);
  if (!applicationTarget) throw new Error('Application tab target was not found');
  await cdp.send('Extensions.triggerAction', { id: extensionId, targetId: applicationTarget.targetId });
  await cdp.detach();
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
