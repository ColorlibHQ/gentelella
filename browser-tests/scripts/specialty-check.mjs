import assert from 'node:assert/strict';

export async function checkSpecialty(page,home) {
  const panel = page.locator('.native-tools[data-ready=true]');
  const command = name => panel.getByRole('button',{name,exact:true});
  const modal = page.locator('dialog[open]');
  const visit = async tool => {
    await page.goto(home + '?tool=' + tool + '&lang=en&mode=light');
    await panel.waitFor();
  };
  await visit('focus');
  const first = panel.locator('[data-focus-id]').first();
  const control = first.locator('select,input').first();
  const heading = (await panel.locator('h1').innerText()).toLowerCase();
  const rows = panel.locator('tbody tr');
  const count = await rows.count();
  assert.ok(count>0);
  assert.ok(await page.locator('a[href*="tool=focus"]').count()>0);
  if (heading.includes('capacity') || heading.includes('replenishment')) {
    await control.fill('8');
    await control.press('Tab');
    await page.reload();
    assert.equal(await control.inputValue(),'8');
  } else if (heading.includes('pipeline') || heading.includes('fulfillment') || heading.includes('attendance')) {
    const next = await control.selectOption({index:2});
    await page.reload();
    assert.equal(await control.inputValue(),next[0]);
    if (heading.includes('attendance')) {
      await panel.locator('[name=attendance-date]').fill('2027-09-10');
      assert.equal(await control.inputValue(),'Unmarked');
    }
  } else if (heading.includes('milestones')) {
    await command('Add milestone').click();
    await modal.locator('[name=title]').fill('Acceptance meeting');
    await modal.locator('button[type=submit]').click();
    await page.reload();
    await rows.filter({hasText:'Acceptance meeting'}).waitFor();
  } else if (heading.includes('exceptions')) {
    await command('Mark reviewed').first().click();
    await page.reload();
    await first.waitFor();
    assert.equal(await rows.count(),count-1);
  } else if (heading.includes('watchlist')) {
    await command('Watch').first().click();
    await page.reload();
    await command('Remove').first().waitFor();
    await control.fill('12.50');
    await control.press('Tab');
    await page.reload();
    assert.equal(Number(await control.inputValue()),12.5);
  } else {
    assert.match(heading,/revenue/);
    const text = await rows.last().innerText();
    await panel.locator('[name=comparison]').selectOption('2');
    assert.notEqual(await rows.last().innerText(),text);
  }
  const exportFile = page.waitForEvent('download');
  await command('Export CSV').click();
  assert.match((await exportFile).suggestedFilename(),/\.csv$/);
  await visit('billing');
  await command('Cancel renewal').click();
  await modal.getByRole('button',{name:'Confirm'}).click();
  await page.reload();
  await command('Resume subscription').click();
  await modal.getByRole('button',{name:'Confirm'}).click();
  await panel.locator('[name=cycle]').selectOption('annual');
  await command('Choose plan').last().click();
  assert.match(await modal.innerText(),/Amount due/i);
  await modal.getByRole('button',{name:'Confirm'}).click();
  await page.reload();
  await command('View invoice').first().click();
  await modal.getByRole('button',{name:'Print invoice'}).waitFor();
  await page.keyboard.press('Escape');
  await panel.locator('[name=invoice-search]').fill('no-such-invoice');
  assert.match(await panel.locator('tbody').innerText(),/No results/i);
  await visit('automations');
  await command('Run now').click();
  await panel.locator('details[open] .tool-stack').first().waitFor();
  await visit('customize');
  for(const name of ['budget','unread']){
    await panel.locator('[name=widget-'+name+']').selectOption('half');
    await page.locator('[data-layout-widget='+name+']').waitFor();
  }
  await command('Reset').click();
}
