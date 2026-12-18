import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function check(page, home) {
  const panel = page.locator('.native-tools[data-tool=templates]');
  const dialog = page.locator('.pb-dialog[open]');
  const example = panel.locator('.pb-page');
  const action = name => panel.getByRole('button', { name, exact: true });
  await page.goto(home + '?tool=templates&catalog=1&lang=en');
  const search = dialog.locator('[name=find-component]');
  await search.fill('chart');
  assert.equal(await dialog.locator('.pb-options button').count(), 1);
  const title = 'Forecast <test> $&';
  await dialog.locator('[name=heading]').fill(title);
  await dialog.locator('summary').click();
  const component = dialog.locator('[name=component-html]');
  await component.waitFor();
  await page.waitForFunction(() => document.querySelector('.pb-dialog [name=component-html]')?.value.includes('Forecast'));
  assert.ok((await component.inputValue()).includes('Forecast &lt;test&gt; $&amp;'));
  await dialog.locator('button[type=submit]').click();
  const bar = example.getByText(title, { exact: true });
  await bar.waitFor();
  await action('Undo').click();
  assert.equal(await bar.count(), 0);
  await action('Redo').click();
  await bar.waitFor();
  await page.reload();
  await bar.waitFor();
  await action('Mobile preview').click();
  await action('RTL preview').click();
  assert.equal(await example.getAttribute('dir'), 'rtl');
  assert.ok((await example.boundingBox()).width <= 391);
  const download = page.waitForEvent('download');
  await action('Download standalone HTML').click();
  const html = await readFile(await (await download).path(), 'utf8');
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /dir="rtl"/);
  assert.ok(html.includes('Forecast &lt;test&gt; $&amp;'));
  assert.doesNotMatch(html, /<(script|link)\b/i);
  await page.goto(home + '?tool=templates&component=orders');
  await dialog.locator('[data-resource=orders][data-state=ready]').waitFor();
  let requests = 0;
  const endpoint = new URL('./api/orders.json', home).href;
  const mock = route => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ json: { items: requests === 2 ? [] : [{
      id: 'TEST-1', customer: 'Sample', product: 'Book', date: '2026-01-02', channel: 'Store', amountCents: 740,
    }] } });
  };
  await page.route(endpoint, mock);
  try {
    await dialog.locator('[name=source]').selectOption('http');
    await dialog.locator('[data-state=error] button').click();
    await dialog.locator('[data-state=empty] button').click();
    await dialog.locator('[data-state=ready]').getByText('TEST-1').waitFor();
    await dialog.locator('button[type=submit]').click();
    await example.getByText('TEST-1').waitFor();
    assert.ok((await panel.locator('[name=html]').inputValue()).includes('TEST-1'));
    await action('Undo').click();
  } finally {
    await page.unroute(endpoint, mock);
  }
  await checkProjects(page, home, panel, action);
}

async function checkProjects(page, home, panel, action) {
  await page.goto(home + '?tool=templates&catalog=1&block=invoice&lang=en');
  const dialog = page.locator('.pb-dialog[open]');
  await dialog.locator('[name=price]').first().waitFor();
  assert.ok(await dialog.locator('.pb-options button').count() >= 30);
  assert.equal(await dialog.locator('[aria-pressed=true]').first().getAttribute('data-kind'), 'invoice');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  const original = await panel.locator('[name=title]').inputValue();
  const load = raw => panel.locator('input[type=file]').setInputFiles({
    name: 'page.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)),
  });
  const title = 'Sales </title><script>window.injected = true</script>';
  const project = { version: 1, title, blocks: [{ kind: 'invoice', price: '12', quantity: '2', tax: '0' },
    { kind: 'form' }, { kind: 'lookup' }, { kind: 'poll' }, { kind: 'tabs' }, { kind: 'budget' }, { kind: 'countdown', deadline: '2028-04-25' }] };
  const apply = page.getByRole('button', { name: 'Apply project', exact: true });
  for (const blocks of [[{ kind: 'orders', source: 'https://other.invalid' }], [{ kind: 'invoice', price: 'NaN' }],
    [{ kind: 'note', html: '<script>' }], Array(25).fill({ kind: 'note' })]) {
    await load({ ...project, blocks });
    await panel.getByRole('alert').first().waitFor();
    assert.equal(await apply.count(), 0);
    assert.equal(await panel.locator('[name=title]').inputValue(), original);
  }
  await load(project);
  await apply.click();
  const download = async name => {
    const pending = page.waitForEvent('download');
    await action(name).click();
    return readFile(await (await pending).path(), 'utf8');
  };
  const saved = JSON.parse(await download('Export project'));
  assert.deepEqual(saved.blocks, project.blocks);
  assert.equal(saved.title, title);
  const preview = panel.locator('.pb-page');
  await preview.locator('[name=price]').fill('90');
  assert.match(await preview.locator('[data-widget=invoice] output').innerText(), /180/);
  await preview.locator('[name=email]').fill('private@example.org');
  const html = await download('Download standalone HTML');
  assert.ok(!html.includes('private@example.org'));
  assert.match(html, /script-src 'nonce-/);
  const offline = await page.context().browser().newPage();
  try {
    await offline.context().setOffline(true);
    await offline.setContent(html);
    assert.equal(await offline.title(), title);
    assert.equal(await offline.locator('script').count(), 1);
    assert.equal(await offline.evaluate(() => window.injected), undefined);
    const total = offline.locator('[data-widget=invoice] output');
    assert.match(await total.innerText(), /24/);
    await offline.locator('[name=quantity]').fill('3');
    assert.match(await total.innerText(), /36/);
    await offline.locator('[data-widget=poll] button').first().click();
    assert.match(await offline.locator('[data-widget=poll] output').first().innerText(), /100%/);
    await offline.locator('[name=lookup]').fill('no-match-here');
    assert.equal(await offline.locator('tbody tr:visible').count(), 0);
    await offline.locator('[data-widget=tabs] button').last().click();
    assert.ok(await offline.locator('.pb-pane').last().isVisible());
    await offline.locator('[name=name]').fill('Sample');
    await offline.locator('[name=email]').fill('sample@example.org');
    await offline.locator('form button').click();
    assert.ok(await offline.locator('form output').isVisible());
  } finally { await offline.close(); }
  await action('Undo').click();
  assert.equal(await panel.locator('[name=title]').inputValue(), original);
  await page.goto(home + '?tool=templates&starter=chart,records,tasks&title=Starter');
  await apply.click();
  assert.equal(await panel.locator('[name=title]').inputValue(), 'Starter');
  await action('Undo').click();
}
