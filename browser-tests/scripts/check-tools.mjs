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
  const tools = page.locator('.native-tools[data-ready="true"]');
  async function visit(name) {
    await page.goto(home + '?tool=' + name);
    await tools.waitFor();
    assert.equal(await tools.getAttribute('data-tool'), name);
    assert.equal(await page.locator('[role="alert"].tool-notice').count(), 0);
  }
  const action = name => tools.getByRole('button', { name, exact: true });
  const widgets = page.locator('[data-widget-title]');
  const names = () => widgets.evaluateAll(items => items.map(item => item.dataset.widgetTitle));
  await visit('customize');
  const sections = tools.locator('.tool-item');
  const titles = await names();
  assert.ok(titles.length > 1);
  assert.equal(await sections.count(), titles.length);
  await sections.first().getByRole('button', { name: /^Move down/ }).click();
  await sections.first().getByRole('button', { name: 'Hide' }).click();
  await tools.getByRole('link', { name: 'Done' }).click();
  await page.waitForURL(home);
  await page.locator('[data-widget-title][data-native-hidden]').waitFor({ state: 'attached' });
  assert.equal(await widgets.first().isVisible(), false);
  assert.deepEqual(await names(), [titles[1], titles[0], ...titles.slice(2)]);
  await visit('customize');
  await action('Reset').click();
  assert.deepEqual(await names(), titles);
  assert.equal(await widgets.first().isVisible(), true);
  await visit('templates');
  const title = tools.locator('input[name=title]');
  const snippet = tools.locator('textarea[name=html]');
  const rows = tools.locator('.tool-table tbody');
  // Mobile reports stack cells while the builder renders a conventional table.
  // Compare the visible values and order independently of layout whitespace.
  const readRows = () => rows.locator('tr').evaluateAll(items =>
    items.map(tr => [...tr.cells].map(cell => cell.innerText.trim())));
  const firstView = await readRows();
  assert.ok(firstView.length);
  const titleAtStart = await title.inputValue();
  await title.fill('Quarterly <report>');
  await action('Add component').click();
  assert.equal(await sections.count(), 3);
  assert.match(await snippet.inputValue(), /Quarterly &lt;report&gt;/);
  const download = page.waitForEvent('download');
  await action('Download HTML').click();
  assert.equal((await download).suggestedFilename(), 'gentelella-page.html');
  await visit('templates');
  assert.equal(await sections.count(), 3);
  assert.equal(await title.inputValue(), 'Quarterly <report>');
  await action('Remove').last().click();
  assert.equal(await sections.count(), 2);

  await visit('analyst');
  await tools.locator('[name=question]').fill('How many orders?');
  await action('Ask').click();
  await tools.locator('.tool-msg').waitFor();
  await visit('analyst');
  assert.match(await tools.locator('.tool-msg').innerText(), /How many orders/);
  await action('New chat').click();
  assert.equal(await tools.locator('.tool-msg').count(), 0);
  await visit('report');
  assert.equal(await tools.locator('.tool-section').first().innerText().then(s => s.toLowerCase()), titleAtStart.toLowerCase());
  assert.deepEqual((await readRows()).slice(0, firstView.length), firstView);
  assert.deepEqual(errors, []);
  console.log('Gentelella dashboard layout, page export, analyst and reports passed.');
} finally {
  await browser.close();
}
