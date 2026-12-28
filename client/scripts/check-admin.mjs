import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeRelease } from '../../server/src/release-fixture.mjs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { createApiServer } from '../../server/src/http.js';
import { openTemplateRegistry } from '../../server/src/template-registry.mjs';

let time = Date.now();
const root = mkdtempSync(join(realpathSync.native(tmpdir()), 'panel-'));
const registry = openTemplateRegistry({ databasePath: ':memory:', artifactRoot: join(root, 'artifacts'),
  releaseInbox: join(root, 'inbox'), now: () => time });
const proxy = createServer();
let server, browser;
try {
  const secret = randomBytes(24).toString('hex');
  await registry.auth.provision('operator', secret, 'ADMIN');
  await registry.auth.provision('owner', secret);
  registry.createCategory({ slug: 'wedding', name: 'Wedding' });
  makeRelease(join(root, 'package'));
  registry.registerPackage(join(root, 'package'));
  makeRelease(join(root, 'inbox', 'incoming'), '1.1.0');
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  server = await preview({ preview: {
    host: '127.0.0.1', port: 0, open: false,
    proxy: { '/api': { target: 'http://127.0.0.1:' + proxy.address().port, changeOrigin: false } },
  } });
  const base = new URL(server.resolvedUrls.local[0]).origin;
  const api = createApiServer({ registry, appOrigin: base });
  proxy.on('request', (req, res) => api.emit('request', req, res));
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  const label = name => page.getByLabel(name, { exact: true });
  const button = name => page.getByRole('button', { name, exact: true });
  const visible = text => page.getByText(text, { exact: true }).waitFor();
  async function login(name) {
    await label('Логин').fill(name);
    await page.keyboard.press('Tab');
    assert.ok(await label('Пароль').evaluate(el => el === document.activeElement));
    await page.keyboard.type(secret);
    await page.keyboard.press('Enter');
  }
  async function layout() {
    for (const width of [1440, 831, 830, 390, 320]) {
      await page.setViewportSize({ width, height: 760 });
      for (const theme of ['light', 'dark']) {
        await page.locator('html[data-theme="' + theme + '"]').waitFor();
        assert.ok(await page.locator('#root > div').evaluate(el => el.scrollWidth <= el.clientWidth), String(width));
        await page.locator('header button[title]').click();
      }
    }
  }

  const direct = base + '/admin/invitations?next=https://invalid.example';
  await page.goto(direct);
  await visible('Вход в панель');
  await layout();
  await login('owner');
  await visible('Доступ закрыт');
  assert.equal(await page.locator('nav').count(), 0);
  await button('Выйти').click();
  await login('operator');
  await button('Выйти').waitFor();
  assert.equal(page.url(), direct);
  await page.reload();
  await button('Выйти').waitFor();
  await layout();

  await visible('Приглашений пока нет.');
  await page.route('**/api/invitations', route => route.fulfill({ status: 500, json: {} }), { times: 1 });
  await button('Обновить список').click();
  await button('Повторить').click();
  await visible('Приглашений пока нет.');
  await label('Название').fill('Test invitation');
  await page.locator('[name=owner]').selectOption({ label: 'owner' });
  await page.locator('[name=template]').selectOption('example');
  await page.route('**/api/invitations', route => route.fulfill({ status: 500, json: {} }), { times: 1 });
  await button('Создать черновик').click();
  await page.getByRole('alert').waitFor();
  assert.equal(await label('Название').inputValue(), 'Test invitation');
  assert.equal(await page.locator('[name=template]').inputValue(), 'example');
  await button('Создать черновик').evaluate(el => { el.click(); el.click(); });
  await visible('Test invitation');
  await page.reload();
  await visible('Test invitation');
  assert.equal(await page.locator('li').count(), 1);
  await layout();

  await page.getByRole('link', { name: 'Шаблоны' }).click();
  await button('Проверить сборку').click();
  await visible('Example · 1.1.0');
  await layout();
  await button('Зарегистрировать').click();
  await visible('Версия зарегистрирована.');
  await button('Проверить сборку').click();
  await button('Зарегистрировать').click();
  await visible('Версия проверена. Изменений нет.');
  assert.equal(registry.listPublicTemplates()[0].version, '1.1.0');

  time += 28800000;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await visible('Вход в панель');
  await login('operator');
  await button('Выйти').click();
  await visible('Вход в панель');
  await page.reload();
  await visible('Вход в панель');
  assert.deepEqual(errors, []);
  console.log('Passed: admin session, direct link, keyboard, role denial, expiry, logout, themes and layout.');
} finally {
  await browser?.close();
  await server?.close();
  proxy.closeAllConnections();
  proxy.close();
  registry.close();
  rmSync(root, { recursive: true, force: true });
}
