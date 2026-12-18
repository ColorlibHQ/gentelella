// Exercise the original controls, including narrow RTL layouts and safe HTML export.
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const base = 'http://127.0.0.1:4179/';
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
  async function visit(path) {
    await page.goto(new URL(`${path}.html`, base).href);
    await page.locator('html[data-examples-ready="true"]').waitFor({ state: 'attached' });
  }

  await visit('production/form_buttons');
  const sample = page.locator('.card-body button.btn-primary').first();
  const panel = page.locator('.native-example');
  const code = panel.locator('.native-code');
  const original = await sample.innerText();
  for (const [width, language, mode] of [[390, 'ar', 'dark'], [1440, 'en', 'light']]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(([locale, theme]) => {
      window.legacyPreferences.setLanguage(locale);
      window.legacyPreferences.setMode(theme);
    }, [language, mode]);
    await sample.click();
    await code.waitFor();
    await panel.locator('input[type="text"]').fill('<test> &');
    await panel.locator('input[type="checkbox"]').check();
    assert.match(await code.inputValue(), /&lt;test&gt; &amp;/);
    assert.match(await code.inputValue(), /disabled/);
    assert.equal(await panel.locator('test').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    await panel.locator('input[type="text"]').press('Escape');
    assert.equal(await panel.count(), 0);
    assert.ok(await sample.evaluate(node => node === document.activeElement));
  }
  assert.equal(await sample.innerText(), original);
  await visit('production/form');
  const target = page.locator('form:has(#client)').first();
  await target.waitFor({ state: 'attached' });
  const name = target.locator('input').first();
  await name.fill('Session draft');
  await target.getByRole('button', { name: 'Save as draft' }).click();
  await page.reload();
  await page.locator('html[data-examples-ready="true"]').waitFor({ state: 'attached' });
  assert.equal(await name.inputValue(), 'Session draft');
  await visit('production/register');
  const auth = page.locator('.auth-card form');
  await auth.locator('input[type="text"]').first().fill('Example User');
  await auth.locator('input[type="email"]').fill('demo@example.test');
  for (const input of await auth.locator('input[type="password"]').all()) await input.fill('Sample-only-254!');
  for (const input of await auth.locator('input[type="checkbox"]').all()) await input.check({ force: true });
  await auth.locator('button[type="submit"]').click();
  await page.waitForURL(new URL('production/index.html', base).href);
  await visit('production/login');
  await auth.locator('input[type="email"]').fill('demo@example.test');
  await auth.locator('input[type="password"]').fill('Sample-only-254!');
  await auth.locator('button[type="submit"]').click();
  await page.waitForURL(new URL('production/index.html', base).href);
  assert.deepEqual(errors, []);
  console.log('Gentelella native interactions passed.');
} finally {
  await browser.close();
}
