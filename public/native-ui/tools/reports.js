import { reveal } from './links.js';
import {
  adapter,
  t,
  el,
  link,
  row,
  grid,
  button,
  card,
  metric,
  field,
  muted,
  table,
  dialog,
  url,
  params,
  page,
  download,
  notice
} from './core.js';
import * as native from './data/dashboard-report.js';
import { reportCsv, number } from './data/report-tools.js';
import { CHANNELS, getReport, formatMoney } from './data/sales-data.js';
import { savedTable } from './views.js';
import { changed, dashboardFilters } from './report-context.js';

function inspect(label, columns, rows) {
  const view = el(
    'div',
    'tool-stack',
    table(columns, rows),
    row(
      button(
        'Export selection',
        () =>
          download(
            'selection.csv',
            reportCsv({
              columns: columns.map(key => t(key)),
              rows: rows.map(cells => ({ cells }))
            }),
            'text/csv'
          ),
        true
      )
    )
  );
  return dialog(label, view, 'report-selection');
}

function chart(title, points, columns) {
  const max = points.reduce((top, item) => Math.max(top, item.value), 1);
  const bars = el('div', 'report-bars');
  for (const point of points) {
    const bar = el('span', 'report-fill');
    bar.style.width = (point.value / max) * 100 + '%';
    const control = button('', () => inspect(point.label, columns, point.rows));
    control.className = 'report-point';
    control.setAttribute('aria-haspopup', 'dialog');
    control.append(
      el('span', 'report-category', point.label),
      el('span', 'report-track', bar),
      el('strong', '', point.caption)
    );
    bars.append(control);
  }
  return el(
    'div',
    'report-chart',
    el('strong', '', t(title)),
    muted('Select a bar to inspect and export its records.'),
    bars
  );
}

function dashboardPoints(view) {
  if (['metis', 'cooladmin'].includes(adapter.slug)) {
    // Report the number of tasks per status instead of plotting a binary completion flag.
    return view.options
      .slice(1)
      .map(([, label]) => {
        const rows = view.rows.filter(item => item.cells.at(-1) === label).map(item => item.cells);
        return { label, rows, value: rows.length, caption: number(rows.length) };
      })
      .filter(item => item.rows.length);
  }
  return view.rows.map(({ cells, weight }) => ({
    label: cells[0],
    caption: cells.at(-1),
    value: weight,
    rows: [cells]
  }));
}

function report({ content, actions, render }) {
  const view = native.report(params.get('scope'), params);
  const select = field('Filter', 'filter', view.selected, view.options);
  select.addEventListener('change', event => {
    native.changeFilter(event.target.value);
    for (const key of ['point', 'stamp', 'language', ...Object.keys(view.context || {})])
      params.delete(key);
    params.set('scope', event.target.value);
    history.replaceState(null, '', '?' + params);
    render();
  });
  actions.prepend(
    button('Export report', () => download('report.csv', reportCsv(view), 'text/csv')),
    link('Ask analyst', url('analyst', { topic: 'dashboard', ...dashboardFilters(view) }), true)
  );
  const rows = view.rows.map(entry => {
    const cells = [...entry.cells];
    if (entry.href) {
      const anchor = el('a', '', cells[0]);
      anchor.href = entry.href;
      cells[0] = anchor;
    }
    return cells;
  });
  const points = dashboardPoints(view);
  const warning = changed(view, Object.fromEntries(params));
  const panel = card(
    native.title(),
    row(select, link('Client milestones', url('focus')), link('Sales report', url('sales'))),
    el('p', 'tool-note', view.summary),
    points.length ? chart(view.columns.at(-1), points, view.columns) : null
  );
  if (warning) notice(panel.querySelector('.tool-body'), warning);
  content.append(
    grid(...view.stats.map(values => metric(...values))),
    panel,
    savedTable({
      title: 'Matching records',
      name: 'report',
      context: dashboardFilters(view),
      columns: view.columns,
      rows
    })
  );
  if (/^\d+$/.test(params.get('point'))) {
    const offset = adapter.slug === 'elaadmin' ? 12 - points.length : 0;
    const point = points[Number(params.get('point')) - offset];
    if (point) {
      const modal = inspect(point.label, view.columns, point.rows);
      modal.addEventListener(
        'close',
        () => {
          params.delete('point');
          history.replaceState(null, '', '?' + params);
        },
        { once: true }
      );
    }
  }
}

function sales({ content, actions }) {
  const data = getReport(Object.fromEntries(params));
  const { period, channel, day } = data.filters;
  const days = getReport({ period }).days.map(item => [item.date, item.date]);
  const filters = row(
    field('Period', 'period', period, [
      ['week', 'This week'],
      ['prior', 'Last week']
    ]),
    field('Channel', 'channel', channel, [
      ['all', 'All'],
      ...CHANNELS.map(item => [item.key, item.label])
    ]),
    field('Day', 'day', day, [['', 'All'], ...days])
  );
  filters.addEventListener('change', () => {
    const values = Object.fromEntries(
      [...filters.querySelectorAll('select')].map(node => [node.name, node.value])
    );
    if (values.period !== period) values.day = '';
    location.assign(url('sales', values));
  });
  actions.prepend(link('Ask analyst', url('analyst', { topic: 'sales', ...data.filters }), true));
  const columns = ['Order', 'Date', 'Customer', 'Product', 'Revenue'];
  const cells = item => [
    item.id,
    item.date,
    item.customer,
    item.product,
    formatMoney(item.amountCents)
  ];
  function points(items, key) {
    return items.map(item => ({
      label: item.label ? t(item.label) : item.date,
      value: item.revenueCents,
      caption: formatMoney(item.revenueCents),
      rows: data.rows.filter(record => record[key] === (item.key || item.date)).map(cells)
    }));
  }
  const panel = card(day || data.start + ' – ' + data.end, filters);
  const warning = changed(data, Object.fromEntries(params));
  if (warning) notice(panel.querySelector('.tool-body'), warning);
  content.append(
    panel,
    grid(
      metric('Revenue', formatMoney(data.revenueCents)),
      metric('Orders', data.rows.length),
      metric('Previous period', formatMoney(data.previousRevenueCents))
    ),
    grid(
      card('', chart('Sales by channel', points(data.channels, 'channel'), columns)),
      card('', chart('Daily sales', points(data.days, 'date'), columns))
    ),
    savedTable({
      title: 'Orders',
      name: 'orders',
      context: data.filters,
      columns,
      rows: data.rows.map(cells)
    })
  );
  const selected = data.rows.find(item => item.id === params.get('order'));
  if (selected) {
    const input = content.querySelector('[name=query]');
    input.value = selected.id;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    reveal(content.querySelector('tbody tr'));
  }
}

export async function render(ctx) {
  if (page === 'analyst') {
    const { analyst } = await import('./analyst.js');
    return analyst(ctx);
  }
  return page === 'report' ? report(ctx) : sales(ctx);
}
