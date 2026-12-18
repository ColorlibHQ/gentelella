// scripts/smoke.mjs
//
// Visit every entry HTML in dist/ via vite preview, asserting:
//   • the page returns 2xx
//   • no console.error
//   • no unhandled promise rejection
//   • no failed network requests for same-origin resources
//
// Run after `npm run build`. Exits non-zero on any failure for CI.
//
// Usage:
//   npm run build && npm run smoke
//
// Optional env:
//   PREVIEW_URL  — full origin to test against (skips spawning a server)
//   FILTER       — substring; only test pages whose path includes it

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const FILTER = process.env.FILTER || '';

async function listPages() {
  const dir = path.resolve('dist/production');
  const entries = await readdir(dir);
  return entries
    .filter((name) => name.endsWith('.html'))
    .filter((name) => name.includes(FILTER))
    .sort()
    .map((name) => `/production/${name}`);
}

function spawnPreview() {
  if (process.env.PREVIEW_URL) {return Promise.resolve({ url: process.env.PREVIEW_URL, kill: () => {} });}
  if (!existsSync('dist/production/index.html')) {
    console.error('No dist/ — run `npm run build` first.');
    process.exit(1);
  }
  const port = process.env.PREVIEW_PORT || '9174';
  const proc = spawn('npx', ['vite', 'preview', '--port', port, '--host'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, PREVIEW_PORT: port }
  });
  return new Promise((resolve, reject) => {
    let url = '';
    const onData = (chunk) => {
      const m = chunk.toString().match(/Local:\s+(https?:\/\/[^\s]+)/);
      if (m) {
        url = m[1].replace(/\/$/, '');
        proc.stdout.off('data', onData);
        setTimeout(() => resolve({ url, kill: () => proc.kill() }), 400);
      }
    };
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => { if (!url) {reject(new Error(`preview exited ${code}`));} });
  });
}

async function checkHeader(page, url) {
  const bell = page.locator('.tb-notifications');
  const count = bell.locator('.dot');
  await bell.click();
  const panel = page.locator('.panel-notifications');
  await panel.waitFor();
  const bounds = await panel.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width + 1);
  await panel.locator('[data-action="mark-all"]').click();
  await panel.locator('.panel-link').click();
  await page.waitForURL(/notifications\.html$/);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('#count-unread').textContent(), '0');
  assert.equal(await count.isVisible(), false);
  await page.locator('.tb-messages').click();
  await page.locator('.panel-messages .panel-row').first().click();
  await page.waitForURL(/inbox\.html\?message=msg-1$/);
  await page.locator('#inbox-reader').getByText('Re: Q1 design review', {exact:true}).waitFor();
  // The reader loads its project and calendar actions after showing the subject.
  await page.locator('#inbox-reader .flow-task').waitFor();
  await page.locator('#inbox-reader .flow-event').waitFor();
  await page.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.tb-messages .dot').textContent(), '2');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs label:has(input[value="ar"])').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.locator('#legacy-prefs label:has(input[value="en"])').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  await page.keyboard.press('Escape');
  await page.locator('.theme-toggle').click();
  const mode = await page.locator('html').getAttribute('data-theme');
  assert.equal(await page.evaluate(() => localStorage.getItem('gentelella-desk-theme')), mode);
}

async function checkOrderFlow(page) {
  const panel = page.locator('#recent-orders[data-ready]');
  await panel.getByRole('searchbox').fill('smith');
  assert.equal(await panel.locator('tbody tr:visible').count(), 1);
  await panel.getByRole('combobox').selectOption({ label: 'Pending' });
  assert.equal(await panel.locator('tbody tr:visible').count(), 0);
  await panel.getByRole('button', { name: 'Clear' }).click();
  await panel.getByRole('combobox').selectOption({ label: 'Pending' });
  await panel.locator('#all-orders').click();
  await page.waitForURL(/orders\.html\?status=Pending$/);
  await page.getByText('2 orders', { exact: true }).waitFor();
  assert.equal(await page.locator('#orders-rows tr').count(), 2);

  const status = page.locator('#order-status');
  await status.selectOption({ label: 'Paid' });
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await status.inputValue(), 'Paid');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-export-btn]').click()
  ]);
  const csv = await readFile(await download.path(), 'utf8');
  assert.match(csv, /Paid/);
  assert.doesNotMatch(csv, /Pending/);
  assert.equal(csv.trim().split('\n').length, 14); // 13 paid orders + header, across both pages
}

async function checkPage(page, url) {
  const errors = [];
  const onConsole = (msg) => { if (msg.type() === 'error') {errors.push(`console: ${msg.text()}`);} };
  const onPageError = (err) => errors.push(`pageerror: ${err.message}`);
  const onFailed = (req) => {
    // Same-origin failures only — cross-origin (Google Fonts, CDN) are out of scope.
    if (req.url().startsWith(new URL(url).origin)) {
      errors.push(`failed: ${req.url()} (${req.failure()?.errorText || '?'})`);
    }
  };
  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('requestfailed', onFailed);

  const resp = await page.goto(url, { waitUntil: 'networkidle' });
  if (!resp || !resp.ok()) {errors.push(`http: ${resp?.status() || '?'}`);}

  // Give async modules (charts, datatables) a beat to settle and surface any
  // late errors.
  await page.waitForTimeout(600);

  if (url.endsWith('/production/index.html') && !errors.length) {
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 360, height: 800 });
      await checkHeader(page, url);
      await checkOrderFlow(page);
    } catch (error) {
      errors.push('Orders workflow: ' + error.message);
    } finally {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.emulateMedia({ reducedMotion: null });
    }
  }

  if (/\/(form_upload|general_elements|landing|map|page_403|profile|theme)\.html$/.test(url)) {
    const original = page.viewportSize();
    try {
      await page.setViewportSize({ width: 320, height: 800 });
      if (url.endsWith('/production/theme.html')) {
        await page.evaluate(() => {
          localStorage.setItem('gentelella-desk-appearance-v1', JSON.stringify({ accent: '#abcabc' }));
        });
        await page.reload();
        await page.locator('.theme-swatch[title="Blue"]').click();
        const primary = await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--primary').trim());
        assert.equal(primary, '#066fd1');
      }
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth + 1,
        null, { timeout: 2000 });
    } catch (error) {
      errors.push('Mobile page check: ' + error.message);
    } finally {
      if (url.endsWith('/production/theme.html')) {
        await page.evaluate(() => {
          localStorage.removeItem('gentelella-desk-appearance-v1');
          sessionStorage.removeItem('gentelella:theme-overrides');
        });
      }
      await page.setViewportSize(original);
    }
  }

  page.off('console', onConsole);
  page.off('pageerror', onPageError);
  page.off('requestfailed', onFailed);
  return errors;
}

async function main() {
  const { url: baseUrl, kill } = await spawnPreview();
  const pages = await listPages();
  console.log(`→ smoke-testing ${pages.length} pages against ${baseUrl}`);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();

  let failed = 0;
  for (const urlPath of pages) {
    const errors = await checkPage(page, baseUrl + urlPath);
    const slug = urlPath.replace('/production/', '').replace('.html', '');
    if (errors.length) {
      failed += 1;
      console.log(`  ✗ ${slug}`);
      errors.forEach((e) => console.log(`      ${e}`));
    } else {
      console.log(`  ✓ ${slug}`);
    }
  }

  await browser.close();
  kill();

  if (failed) {
    console.log(`\n→ ${failed} page(s) failed`);
    process.exit(1);
  }
  console.log(`\n→ all ${pages.length} pages passed`);
}

main().catch((e) => { console.error(e); process.exit(1); });
