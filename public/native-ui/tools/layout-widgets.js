import { t, el, card, row, link, muted, url } from './core.js';

async function summary() {
  const report = await import('./data/dashboard-report.js');
  const view = report.report();
  return card(
    report.title(),
    el('p', 'tool-note', view.summary),
    row(
      link('View records', url('report', { scope: view.selected, ...view.context })),
      link(
        'Ask analyst',
        url('analyst', { topic: 'dashboard', scope: view.selected, ...view.context })
      )
    )
  );
}

async function milestones() {
  const { readTasks } = await import('./data/task-store.js');
  const tasks = readTasks()
    .filter(task => task.milestone && !task.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);
  return card(
    'Open milestones',
    ...tasks.map(task => {
      const anchor = el('a', '', task.title);
      anchor.href = url('projects', { project: task.projectId, task: task.id });
      return el('div', 'tool-item', anchor, muted(task.dueDate));
    }),
    tasks.length ? null : muted('No results'),
    row(link('Milestones', url('projects', { view: 'milestones' })))
  );
}

async function agenda() {
  const { readEvents } = await import('./data/calendar-store.js');
  const events = readEvents()
    .filter(item => item.source)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 4);
  return card(
    'Events from messages',
    ...events.map(event => {
      const anchor = el('a', '', event.title);
      anchor.href = url('calendar', { event: event.id });
      return el('div', 'tool-item', anchor, muted(event.start.replace('T', ' ')));
    }),
    events.length ? null : muted('Schedule an event from an email or chat.'),
    row(link('Calendar', url('calendar')))
  );
}

async function sales() {
  const { getReport, formatMoney } = await import('./data/sales-data.js');
  const data = getReport({});
  return card(
    'Sales report',
    muted(data.start + ' – ' + data.end),
    el('strong', 'tool-metric', formatMoney(data.revenueCents)),
    muted(t('Orders') + ' · ' + data.rows.length),
    row(link('View records', url('sales', data.filters)))
  );
}

async function budget() {
  const { getBudgetSnapshot, formatCost } = await import('./data/usage-model.js');
  const data = getBudgetSnapshot();
  const meter = el('progress');
  meter.max = 100;
  meter.value = Math.min(100, data.percentUsed);
  meter.setAttribute('aria-label', t('Monthly budget used'));
  return card(
    'AI spending',
    row(
      el('strong', 'tool-metric', formatCost(data.spendMicros)),
      muted(data.percentUsed.toFixed(1) + '% · ' + data.month)
    ),
    meter,
    row(link('Usage', url('usage')), link('Automations', url('automations')))
  );
}

async function unread() {
  const { readMail } = await import('./data/mail-store.js');
  const threads = readMail().threads.filter(item => item.unread && !item.archived);
  return card(
    'Unread mail',
    el('strong', 'tool-metric', String(threads.length)),
    ...threads.slice(0, 3).map(item => {
      const anchor = el('a', '', item.subject);
      anchor.href = url('email', { thread: item.id });
      return anchor;
    }),
    row(link('Team inbox', url('email')))
  );
}

export function cards(entries) {
  const sources = { summary, milestones, agenda, sales, budget, unread };
  return Promise.all(
    entries
      .slice(0, 6)
      .filter(item => Object.hasOwn(sources, item?.id))
      .map(async entry => {
        const node = await sources[entry.id]();
        node.dataset.layoutWidget = entry.id;
        if (entry.width === 'full') node.dataset.layoutSize = 'full';
        return node;
      })
  );
}
