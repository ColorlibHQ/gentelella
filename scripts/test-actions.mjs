import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';
test('Local dashboard, project, contact, customer, profile and catalog controls', async context => {
  const host = await preview({
    configFile: false,
    publicDir: false,
    build: { outDir: 'dist' },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error'
  });
  context.after(() => host.close());
  const url = 'http://127.0.0.1:' + host.httpServer.address().port;
  const browser = await chromium.launch();
  context.after(() => browser.close());
  await Promise.all(
    [390, 1440].map(async width => {
      const page = await browser.newPage({
        viewport: { width, height: 870 },
        reducedMotion: 'reduce',
        colorScheme: width === 390 ? 'dark' : 'light',
        serviceWorkers: 'block'
      });
      await page.route('**/*', route =>
        route.request().url().startsWith(url) ? route.continue() : route.abort()
      );
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', error => errors.push(page.url() + ' ' + error.message));
      const visit = name => page.goto(url + '/production/' + name + '.html');
      const run = key => page.click('[data-command=' + key + ']');
      async function add(command, values) {
        await run(command);
        const fields = page.locator('.modal-backdrop.show .modal-body .form-control');
        for (const [i, value] of values.entries()) if (value) await fields.nth(i).fill(value);
        await page.click('.modal-backdrop.show .modal-footer .btn-primary');
      }
      await visit('index');
      const tool = page.locator('.sidebar-nav a[href="index.html?tool=analyst"]');
      if (width < 992) await page.click('.sidebar-toggle');
      await tool.click();
      await page.locator('.native-tools[data-tool=analyst][data-ready=true]').waitFor();
      assert.equal(await tool.getAttribute('aria-current'), 'page');
      assert.equal(await page.locator('.sidebar-nav [aria-current=page]').count(), 1);
      await page.goto(url + '/production/inbox.html#compose');
      await page.fill('#compose-to', 'recipient@example.org');
      await page.fill('#compose-subject', 'Local follow-up');
      await page.fill('#compose-body', 'Keep the draft private');
      await page.click('.modal-footer button:has-text("Save draft")');
      await page.reload();
      assert.deepEqual(await page.evaluate(() => window.dashboardRecords('Local follow-up')), []);
      await visit('inbox');
      await page.click('.inbox-folder[data-view=drafts]');
      await page.click('.inbox-item:has-text("Local follow-up")');
      await page.click('[data-action=edit-draft]');
      await page.click('.modal-footer button:has-text("Send")');
      await visit('projects');
      const [sent] = await page.evaluate(() => window.dashboardRecords('Local follow-up'));
      await page.goto(url + '/production/' + sent.href);
      await page.locator('.inbox-folder.active[data-view=sent]').waitFor({ state: 'attached' });
      await page.locator('.flow-highlight .flow-task').click();
      await page.click('dialog.task-editor button[type=submit]');
      await page.reload();
      await page.click('.flow-highlight a.flow-task');
      await page.click('dialog.task-editor .flow-back');
      await page.locator('.flow-highlight:has-text("Local follow-up")').waitFor();
      await visit('projects');
      await page.locator('[data-flow-board]:has-text("Local follow-up")').waitFor();
      await add('project', ['Demo test', 'Sample', 'Description', '2027-01-01']);
      await page.reload();
      await page.click('.project-card:has-text("Demo test")');
      await page.waitForURL(/project_detail/);
      await add('task', ['Start work']);
      await page.reload();
      await page.click('.todo-row:has-text("Start work") .todo-cb');
      await page.reload();
      await page.locator('.todo-row.done:has-text("Start work")').waitFor();
      await visit('contacts');
      await add('invite', ['Jane', 'j@example.org']);
      await page.reload();
      await page.locator('.contact-card:has-text("Jane")').waitFor();
      await visit('e_commerce');
      await add('product', ['Book', null, '18']);
      await page.locator('.product-card:has-text("Book")').waitFor();
      await visit('tables');
      await add('customer', ['John Sample', 'Demo', null, '150']);
      await page.locator('tbody tr:has-text("John Sample")').waitFor();
      const download = page.waitForEvent('download');
      await run('export');
      assert.match((await download).suggestedFilename(), /csv/);
      await visit('profile');
      await page.fill('#firstName', 'Test');
      await run('save');
      await page.reload();
      assert.equal(await page.inputValue('#firstName'), 'Test');
      await visit('index3');
      await add('deal', ['Test deal', '250']);
      await page.reload();
      await page.getByText('Test deal', { exact: false }).first().waitFor();
      await visit('index4');
      await add('drill', []);
      await page.click('[data-drill] button');
      await visit('index2');
      await page.waitForSelector('[data-period]');
      await page.locator('.chart-tab').nth(1).click();
      await page.waitForSelector('[data-period="30d"]');
      for (const name of [
        'index',
        'settings',
        'widgets',
        'product_detail',
        'invoice',
        'order_detail',
        'tables_dynamic',
        'chartjs',
        'user_management'
      ])
        await visit(name);
      assert.deepEqual(errors, []);
      await page.close();
    })
  );
});
