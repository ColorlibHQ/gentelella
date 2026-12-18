import { checkSpecialty } from './specialty-check.mjs';
import { check as views } from './views-check.mjs';
import { check as report } from './report-check.mjs';
import { check as builder } from './builder-check.mjs';
import { check as design } from './design-check.mjs';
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
  const home = base + 'production/index.html';
  page.setDefaultTimeout(12000);
  await views(page,home);
  await report(page,home);
  await builder(page,home);
  await design(page,home);
  await checkSpecialty(page,home);
  assert.deepEqual(errors,[]);
  process.stdout.write('Views, timeline, reports, starter pages, builder and appearance passed.\n');
} finally {
  await browser.close();
}
