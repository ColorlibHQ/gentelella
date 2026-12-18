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
  const finder = page.locator('dialog.flow-finder[open]');
  const search = finder.locator('[role=combobox]');
  const result = selector => finder.locator('.flow-result' + selector).first();
  const ready = () => page.locator('.native-tools[data-ready=true]').waitFor();
  const dashboard = () => page.goto(home);
  async function find(value, shortcut = 'Control+k') {
    await page.keyboard.press(shortcut);
    await search.waitFor();
    await search.fill(value);
    await finder.locator('.flow-results[aria-busy=false]').waitFor();
  }
  async function follow(selector) {
    await result(selector).click();
    await ready();
  }
  await dashboard();
  await find('');
  await finder.locator('.flow-pin').click();
  assert.equal(await finder.locator('.flow-pin').innerText().then(s => s.toLowerCase()), 'unpin this page');
  await search.press('Escape');
  await page.reload();
  await find('', '/');
  assert.equal(await result('').getAttribute('href'), home);
  await finder.locator('.flow-pin').click();
  await search.fill('Sara Kim');
  await follow('[href*="tool=team&member="]');
  assert.match(await page.locator('.native-tools tbody tr.flow-highlight').innerText(), /Sara Kim/i);
  await find('ORD-10522');
  await follow('[href*="order=ORD-10522"]');
  assert.equal(await page.locator('.native-tools tbody tr').count(),1);
  assert.match(await page.locator('.flow-highlight').innerText(), /ORD-10522/);

  await dashboard();
  await find('Pricing sync');
  await follow('[href*="event=pricing-sync"]');
  const eventDialog = page.locator('dialog.event-editor[open]');
  await eventDialog.waitFor();
  assert.equal(await eventDialog.locator('[name=title]').inputValue(),'Pricing sync');
  await page.keyboard.press('Escape');
  await eventDialog.waitFor({state:'hidden'});
  await page.goto(home + '?tool=projects');
  await ready();
  await page.locator('.native-tools .tool-head button').filter({hasText:'Add task'}).click();
  const editor = page.locator('dialog.task-editor[open]');
  await editor.locator('[name=title]').fill('Mobile QA follow-up');
  await editor.locator('[type=submit]').click();
  await editor.waitFor({state:'hidden'});
  await dashboard();
  await find('Mobile QA');
  await result('[href*="tool=projects&task="]').waitFor();
  await search.press('Enter');
  await editor.waitFor();
  assert.equal(await editor.locator('[name=title]').inputValue(),'Mobile QA follow-up');
  await page.reload();
  await editor.waitFor();
  assert.equal(await editor.locator('[name=title]').inputValue(),'Mobile QA follow-up');
  await page.keyboard.press('Escape');

  await page.setViewportSize({width:320,height:730});
  await page.goto(home + '?mode=dark&lang=ar');
  await page.locator('.legacy-trigger').click();
  await page.locator('#legacy-prefs .lp-search').click();
  await search.waitFor();
  const fits = await finder.evaluate(node => {
    const rect = node.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && node.scrollWidth <= node.clientWidth + 1 &&
      getComputedStyle(node).direction === 'rtl';
  });
  assert.equal(fits,true);
  await search.press('Escape');
  await page.setViewportSize({width:1440,height:940});
  await page.goto(home + '?lang=en&mode=light');
  await find('Dashboard');
  await result('').waitFor();
  await search.press('ArrowDown');
  await search.press('Escape');
  assert.equal(await finder.count(),0);
  // Start from header search, follow the message, then return to the same saved item.
  await page.setViewportSize({width:390,height:844});
  await dashboard();
  await find('Customer feedback summary');
  const mailResult = result('[href*="inbox.html?message=msg-10"]');
  await mailResult.click();
  const holder = page.locator('[data-flow-message]').filter({has:page.locator('.flow-task')}).first();
  await holder.waitFor();
  const marker = await holder.getAttribute('data-flow-message');
  const message = JSON.parse(marker);
  for (const kind of ['task','event']) {
    await holder.locator('button.flow-' + kind).click();
    const modal = page.locator('dialog.' + kind + '-editor[open]');
    const title = 'Follow up from email ' + kind;
    await modal.locator('input[name=title]').fill(title);
    if (kind === 'event') {
      await modal.locator('[name=start]').fill('14:00');
      await modal.locator('[name=end]').fill('14:30');
    }
    await modal.locator('button[type=submit]').click();
    await holder.locator('a.flow-' + kind).waitFor();
    await page.reload();
    await holder.locator('a.flow-' + kind).click();
    await modal.waitFor();
    assert.equal(await modal.locator('[name=title]').inputValue(),title);
    if (kind === 'event') assert.equal(await modal.locator('[name=start]').inputValue(),'14:00');
    await modal.locator('.flow-back').click();
    await holder.locator('a.flow-' + kind).waitFor();
    const back = JSON.parse(await holder.getAttribute('data-flow-message'));
    assert.equal(back.threadId,message.threadId);
    assert.equal(back.messageId,message.messageId);
  }
  await dashboard();
  await find('Follow up from email');
  await result('[href*="tool=calendar&event="]').waitFor();
  await follow('[href*="tool=projects&task="]');
  await editor.getByRole('button',{name:'Delete',exact:true}).click();
  await editor.getByRole('button',{name:'Confirm deletion',exact:true}).click();
  await editor.waitFor({state:'hidden'});
  await dashboard();
  await find('Customer feedback summary');
  await mailResult.click();
  await holder.locator('button.flow-task').waitFor();
  await holder.locator('a.flow-event').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Search, record links, keyboard controls, pins and mobile RTL passed.');
} finally {
  await browser.close();
}
