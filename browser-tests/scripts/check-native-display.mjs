// Check appearance, language and direction across pages and the native tools.
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const base = 'http://dashboard.test/';
const home = `${base}production/index.html`;
const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  page.setDefaultTimeout(7500);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin) return route.abort();
    const path = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (!path.startsWith(root.replace(/\/$/, '') + sep)) return route.abort();
    try {
      await route.fulfill({ path });
    } catch {
      await route.abort();
    }
  });
  const button = page.locator('.legacy-trigger');
  const panel = page.locator('#legacy-prefs');
  const state = async (lang, theme) => {
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    await page.locator(`html[lang="${lang}"][dir="${dir}"][data-legacy-theme="${theme}"] .legacy-trigger`).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
  };
  const choose = async value => {
    await panel.locator('label').filter({ has: page.locator(`input[value="${value}"]`) }).click();
    await panel.locator(`input[value="${value}"]:checked`).waitFor({ state: 'attached' });
  };

  await page.goto(home);
  await state('en', 'light');
  await page.evaluate(() => {
    const field = document.createElement('input');
    field.id = 'language-edit-test';
    field.value = 'Draft';
    document.body.append(field);
  });
  await button.click();
  await choose('dark');
  await choose('ar');
  await state('ar', 'dark');
  assert.equal(await button.getAttribute('aria-label'), 'تفضيلات العرض');
  assert.ok(await page.locator('body').evaluate(el => /[ء-ي]/.test(el.innerText)));
  assert.equal(await page.locator('#language-edit-test').inputValue(), 'Draft');
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  assert.equal(await button.evaluate(el => document.activeElement === el), true);

  await page.goto(home + '?tool=customize');
  await page.locator('[data-tool="customize"][data-ready="true"]').waitFor();
  await state('ar', 'dark');
  await page.goto(home + '?tool=analyst&lang=es');
  await page.locator('[data-tool="analyst"][data-ready="true"]').waitFor();
  await state('es', 'dark');
  await page.goto(home);
  await state('es', 'dark');
  await button.click();
  await choose('system');
  await state('es', 'light');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await state('es', 'dark');
  await choose('en');
  await choose('light');
  await page.reload();
  await state('en', 'light');
  assert.equal(await button.getAttribute('aria-label'), 'Display preferences');
  await page.goto(`${home}?mode=dark`);
  await state('en', 'dark');
  const nativeTheme = await page.evaluate(() => {
    const { bsTheme, theme, legacyTheme } = document.documentElement.dataset;
    return bsTheme || theme || legacyTheme;
  });
  assert.equal(nativeTheme, 'dark');
  await page.goto(home);
  await state('en', 'light');
  assert.deepEqual(errors, []);
  console.log('Verified dashboard tool preferences in all three languages.');
} finally {
  await browser.close();
}
