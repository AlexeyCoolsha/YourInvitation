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
  const context = await browser.newContext({ reducedMotion: 'reduce', colorScheme: 'light' });
  const page = await context.newPage();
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
  let resume;
  const delayed = new Promise(resolve => { resume = resolve; });
  await page.route('**/api/auth/session', async route => {
    await delayed;
    await route.continue();
  }, { times: 1 });
  await page.reload();
  await visible('Проверяем сессию…');
  assert.equal(await page.locator('nav, form, li').count(), 0);
  resume();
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
  await visible('Wedding · Версия 1.0.0');
  await visible('В каталоге');
  await button('Проверить сборку').click();
  await visible('Example · 1.1.0');
  await layout();
  await button('Зарегистрировать').click();
  await visible('Версия зарегистрирована.');
  await visible('Wedding · Версия 1.1.0');
  await button('Проверить сборку').click();
  await button('Зарегистрировать').click();
  await visible('Версия проверена. Изменений нет.');
  assert.equal(registry.listPublicTemplates()[0].version, '1.1.0');

  // Equal timestamps exercise cursor ordering across page boundaries.
  for (let i = 0; i < 4; i++) registry.auth.revoke('owner');
  await page.getByRole('link', { name: 'Приглашения', exact: true }).click();
  await page.getByRole('link', { name: 'История приглашения' }).click();
  await visible('Создание приглашения');
  await visible('Автор · operator');
  await page.getByText('Идентификаторы', { exact: true }).click();
  await page.getByText(/^ID автора · /).waitFor();
  await visible('Страница 1');
  assert.equal(await page.locator('ol li').count(), 1);
  assert.match(await page.locator('time').innerText(), /GMT/);
  const filter = page.getByRole('combobox', { name: 'Приглашение', exact: true });
  const id = await filter.inputValue();
  assert.ok(id);
  await filter.selectOption('');
  await button('Далее').waitFor();
  const numbers = () => page.locator('time').evaluateAll(nodes =>
    nodes.map(node => Number(node.innerText.split('№ ')[1])));
  const first = await numbers();
  assert.equal(first.length, 10);
  assert.ok(first.every((n, i) => !i || n < first[i - 1]));
  await button('Далее').click();
  await visible('Страница 2');
  await visible('Создание администратора');
  await visible('Аккаунт · operator');
  assert.ok((await numbers())[0] < first.at(-1));
  await button('Назад').click();
  await visible('Страница 1');
  assert.deepEqual(await numbers(), first);
  await button('Далее').click();
  await visible('Страница 2');
  await filter.selectOption(id);
  await visible('Страница 1');
  await visible('Создание приглашения');
  await layout();
  await page.goto(base + '/admin/audit?invitationId=missing');
  await visible('Событий пока нет.');
  await page.route('**/api/audit?*', route => route.fulfill({ status: 500, json: {} }), { times: 1 });
  await filter.selectOption('');
  await button('Повторить').click();
  await visible('Страница 1');
  await page.locator('time').first().waitFor();
  time += 28800000;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await visible('Вход в панель');
  assert.equal(await page.locator('time').count(), 0);
  await login('operator');
  await page.locator('time').first().waitFor();
  const second = await context.newPage();
  second.setDefaultTimeout(6000);
  await second.goto(base + '/admin/audit');
  await second.locator('time').first().waitFor();
  await page.bringToFront();
  await button('Выйти').click();
  await visible('Вход в панель');
  await second.getByText('Вход в панель', { exact: true }).waitFor();
  assert.equal(await second.locator('time').count(), 0);
  await second.close();
  await page.reload();
  await visible('Вход в панель');
  const panel = page.getByRole('link', { name: 'Админ-панель' });
  const signIn = page.locator('header').getByRole('button', { name: 'Войти' });
  const dialog = page.getByRole('dialog', { name: 'Вход в аккаунт' });
  await page.goto(base + '/about');
  await signIn.click();
  await dialog.waitFor();
  assert.ok(await label('Логин').evaluate(el => el === document.activeElement));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await signIn.evaluate(el => el === document.activeElement));
  await signIn.click();
  await label('Логин').fill('owner');
  await label('Пароль').fill('wrong');
  await page.keyboard.press('Enter');
  await visible('Проверьте логин и пароль.');
  assert.equal(await label('Пароль').inputValue(), '');
  await login('owner');
  await button('Выйти').waitFor();
  assert.equal(page.url(), base + '/about');
  assert.equal(await panel.count(), 0);
  await page.reload();
  await button('Выйти').waitFor();
  assert.equal(await panel.count(), 0);
  await button('Выйти').click();
  await signIn.click();
  await login('operator');
  await panel.waitFor();
  assert.equal(page.url(), base + '/about');
  await page.getByRole('navigation').getByRole('link', { name: 'Главная' }).click();
  await page.waitForURL(base + '/');
  await page.reload();
  await panel.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 390, 830, 831, 900, 960, 981, 1081, 1161, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await panel.waitFor();
    assert.ok(await page.locator('header .wrapper').evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('a,button')].every(item => {
        const rect = item.getBoundingClientRect();
        return !rect.width || (rect.left >= bounds.left && rect.right <= bounds.right &&
          item.scrollWidth <= item.clientWidth + 1);
      });
    }), 'Header overflow at ' + width);
  }
  await panel.click();
  await visible('Все приглашения');
  await page.getByRole('link', { name: 'Твоё приглашение' }).click();
  await page.waitForURL(base + '/');
  await panel.waitFor();
  registry.auth.revoke('operator');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await panel.waitFor({ state: 'detached' });
  await signIn.click();
  await dialog.waitFor();
  await button('Закрыть').click();
  assert.deepEqual(errors, []);
  console.log('Passed: admin session, direct link, keyboard, role denial, expiry, logout, themes, layout, draft creation, releases, audit and role-aware site header.');
} finally {
  await browser?.close();
  await server?.close();
  proxy.closeAllConnections();
  proxy.close();
  registry.close();
  rmSync(root, { recursive: true, force: true });
}
