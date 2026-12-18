import assert from 'node:assert/strict';

export async function check(page, home) {
  const panel = page.locator('.native-tools[data-ready=true]');
  const action = name => panel.getByRole('button', { name, exact: true });
  const question = panel.locator('[name=question]');
  const picked = panel.locator('[name=conversation]');
  const endpoint = new URL('./api/analyst', home).href;
  const calls = [];
  const intercept = async route => {
    calls.push(route.request().postDataJSON());
    await route.fulfill({ json: calls.length > 1 ? { text: [] } : { text: 'Example <b>server</b> response' } });
  };
  await page.route(endpoint, intercept);
  try {
    await page.goto(home + '?tool=report&lang=en&mode=light');
    const filter = panel.locator('select[name=filter]');
    await filter.selectOption({ index: 1 });
    const firstScope = await filter.inputValue();
    await panel.locator('.report-point').first().click();
    const modal = page.locator('dialog.report-selection[open]');
    assert.ok(await modal.locator('tbody tr').count());
    const download = page.waitForEvent('download');
    await modal.getByRole('button', { name: 'Export selection' }).click();
    assert.equal((await download).suggestedFilename(), 'selection.csv');
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    await panel.locator('a[href*="topic=dashboard"]').click();
    await panel.locator('.tool-msg').first().waitFor();
    await action('Rename chat').click();
    const rename = page.locator('dialog[open]');
    await rename.locator('[name=name]').fill('Saved report');
    await rename.locator('[type=submit]').click();
    const id = await picked.inputValue();
    await question.fill('Draft for later');
    await action('New chat').click();
    assert.equal(await question.inputValue(), '');
    await question.fill('How many orders?');
    await action('Ask').click();
    assert.equal(calls.length, 0);
    await page.reload();
    await picked.selectOption(id);
    await page.waitForURL(link => link.searchParams.get('chat') === id);
    assert.equal(await question.inputValue(), 'Draft for later');
    await page.goto(home + '?tool=report');
    await filter.selectOption({ index: 0 });
    await page.goto(home + '?tool=analyst&chat=' + encodeURIComponent(id));
    await panel.locator('.tool-msg a').first().click();
    assert.equal(await filter.inputValue(), firstScope);
    // A later general-sales conversation can share this filter. Report launches
    // must still resolve to the dashboard evidence for the selected scope.
    await panel.locator('a[href*="topic=dashboard"]').click();
    const href = await panel.locator('.tool-msg a').first().getAttribute('href');
    assert.equal(new URL(href, home).searchParams.get('scope'), firstScope);
    await page.goto(home + '?tool=sales&period=prior&channel=retail');
    await panel.locator('.report-point').first().click();
    await modal.waitFor();
    assert.equal(await modal.locator('tbody tr').count(), await panel.locator('tbody tr').count());
    await page.keyboard.press('Escape');
    await panel.locator('a[href*="topic=sales"]').click();
    await panel.locator('[name=service]').selectOption('server');
    await question.fill('How many orders?');
    await action('Ask').click();
    await panel.getByText('Example <b>server</b> response', { exact: true }).waitFor();
    assert.equal(calls[0].report.filters.channel, 'retail');
    assert.equal(calls[0].report.filters.period, 'prior');
    assert.ok(!('rows' in calls[0].report));
    await question.fill('Compare sales');
    await action('Ask').click();
    await panel.getByText('Server unavailable. Answered locally.').waitFor();
    assert.equal(await panel.locator('[name=service]').inputValue(), 'local');
  } finally {
    await page.unroute(endpoint, intercept);
  }
}
