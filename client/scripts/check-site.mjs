import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const base = server.resolvedUrls.local[0];
let browser;

async function checkLayout(page, width) {
  await page.setViewportSize({ width, height: 1024 });
  const mobile = width <= 830;
  const toggle = page.locator(mobile ? 'nav button[title]' : 'header button[title]');
  await toggle.waitFor();
  assert.equal(await page.locator('button[title]').count(), 1);
  if (mobile) assert.ok(await toggle.evaluate(button => button.matches('nav > :nth-child(5):last-child')));
  for (const theme of ['light', 'dark']) {
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, theme);
    const layout = await toggle.evaluate(button => {
      const next = button.nextElementSibling;
      const hero = document.querySelector('main section').getBoundingClientRect();
      return {
        inMenu: Boolean(button.closest('nav')),
        gap: next?.matches('a[href="/contacts"]') ? next.getBoundingClientRect().left - button.getBoundingClientRect().right : null,
        width: hero.width,
        height: hero.height,
        wrapper: document.querySelector('.wrapper').getBoundingClientRect().width,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });
    const context = JSON.stringify({ width, theme, layout });
    assert.equal(layout.inMenu, mobile, context);
    assert.ok(!layout.overflow, context);
    if (!mobile) assert.ok(layout.gap > 0 && layout.gap <= 24, context);
    if (width >= 1600) {
      assert.ok(Math.abs(layout.width - Math.min(width, 1920)) <= 24, context);
      assert.ok(Math.abs(layout.wrapper - Math.min(1648, width * 0.83333 + 48)) < 1, context);
      assert.equal(layout.height, Math.min(768, width * 0.4), context);
    }
    await toggle.focus();
    await page.keyboard.press('Enter');
    if (!mobile) {
      await page.keyboard.press('Tab');
      assert.ok(await toggle.evaluate(button => document.activeElement === button.nextElementSibling), context);
    }
  }
}

async function checkSwipe(page) {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.locator('nav button').waitFor();
  const port = page.locator('#site-scrollport');
  const session = await page.context().newCDPSession(page);
  const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x: 180, y }],
  });
  for (const [direction, cancel, path] of [[1, true, '/'], [1, false, '/templates'], [-1, false, '/']]) {
    await page.locator('[data-route-scroll-reset]').waitFor({ state: 'detached' });
    await port.evaluate((node, d) => { node.scrollTop = d > 0 ? node.scrollHeight : 0; }, direction);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const start = 300 + 110 * direction;
    await touch('touchStart', start);
    for (let distance = 20; distance <= 200; distance += 20) {
      await touch('touchMove', start - direction * distance);
    }
    await page.locator('[data-edge][data-ready="true"]').waitFor();
    await page.locator('[data-edge] main').waitFor({ state: 'attached' });
    await page.locator('[data-edge] footer a[href="/privacy-policy"]').waitFor({ state: 'attached' });
    await touch('touchMove', start - direction * (cancel ? 110 : 180));
    await page.locator('[data-edge][data-ready="' + !cancel + '"]').waitFor();
    await touch('touchEnd');
    await page.waitForURL(new URL(path, base).href);
    if (!cancel) await page.locator('[data-route-motion=enter]').waitFor({ state: 'attached' });
    await page.locator('[data-pulling]').waitFor({ state: 'detached' });
    await page.locator('html[data-page-transition]').waitFor({ state: 'detached' });
    assert.equal(new URL(page.url()).pathname, path);
  }
  assert.ok(await port.evaluate(node => node.scrollTop > 0 && node.scrollHeight - node.clientHeight - node.scrollTop < 2));
}

async function checkFooter(page) {
  const footer = page.getByRole('contentinfo');
  const privacy = footer.locator('a[href="/privacy-policy"]');
  const consent = footer.locator('a[href="/personal-data-consent"]');

  for (const width of [320, 390, 830, 831, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(new URL('/contacts', base).href);
    await privacy.focus();
    await page.keyboard.press('Tab');
    assert.ok(await consent.evaluate(link => link.matches(':focus-visible')));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await privacy.evaluate(link => link.matches(':focus-visible')));
    const formPrivacy = page.locator('form a[href^="/privacy-policy?version="]');
    assert.equal(await formPrivacy.count(), 1);

    if (width <= 830) {
      const bounds = await footer.evaluate(node => {
        const port = node.closest('#site-scrollport');
        const menu = port.parentElement.querySelector(':scope > nav');
        port.scrollTop = port.scrollHeight;
        return { bottom: node.getBoundingClientRect().bottom, menuTop: menu.getBoundingClientRect().top };
      });
      assert.ok(bounds.bottom <= bounds.menuTop + 1, JSON.stringify({ width, bounds }));
    }

    await page.keyboard.press('Enter');
    await page.waitForURL(new URL('/privacy-policy', base).href);
    await page.getByRole('heading', { level: 1, name: /Политика обработки персональных данных/ }).waitFor();
    await consent.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(new URL('/personal-data-consent', base).href);
    await page.getByRole('heading', { level: 1, name: /Согласие на обработку персональных данных/ }).waitFor();
  }
}

try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route('**/api/template-categories', route => route.fulfill({ json: { categories: [] } }));
  await page.route('**/api/templates', route => route.fulfill({ json: { templates: [] } }));
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 830, 831, 960, 1280, 1440, 1600, 1920, 2560]) await checkLayout(page, width);
  await checkFooter(page);
  await page.goto(base);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await checkSwipe(page);
  assert.deepEqual(errors, []);
  console.log('Passed: 10 widths, both themes, keyboard order, footer links and layout, wide layout and mobile swipe cancellation/navigation.');
} finally {
  await browser?.close();
  await server.close();
}
