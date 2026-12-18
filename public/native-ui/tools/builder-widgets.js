import { adapter, t, el, card, row, field, muted, table } from './core.js';
import { interactive } from './builder-runtime.js';
import { readWorkspace } from './data/workspace-store.js';
import { readTasks, taskAssigneeName } from './data/task-store.js';
import { readProjects, STAGES } from './data/project-records.js';
import { localDate, shiftDay, readEvents, CATEGORIES } from './data/calendar-store.js';
import { getReport, CHANNELS } from './data/sales-data.js';
import { money, number } from './data/report-tools.js';
import { formatDate } from './data/locale-format.js';

export const definitions = [
  ['trend', ['Sales trend', ['period', 'channel']]],
  ['channels', ['Sales by channel', ['period']]],
  ['products', ['Top products', ['period', 'channel', 'limit']]],
  ['customers', ['Top customers', ['period', 'channel', 'limit']]],
  ['invoice', ['Invoice calculator', ['price', 'quantity', 'tax']]],
  ['budget', ['Budget planner', ['target', 'current']]],
  ['goal', ['Goal tracker', ['target', 'current']]],
  ['workload', ['Team workload', ['project', 'limit']]],
  ['board', ['Task board', ['project', 'limit']]],
  ['activity', ['Activity feed', ['limit']]],
  ['profile', ['Member profile', ['member']]],
  ['departments', ['Departments', ['limit']]],
  ['lookup', ['Member search', ['limit']]],
  ['timeline', ['Event timeline', ['category', 'limit']]],
  ['faq', ['Frequently asked questions', ['pairs']]],
  ['tabs', ['Tabbed content', ['pairs']]],
  ['poll', ['Quick poll', ['question', 'choices']]],
  ['countdown', ['Countdown', ['deadline', 'finished']]]
];

const numeric = {
  target: ['Target', 1, 100000000],
  current: ['Current amount', 0, 100000000],
  price: ['Unit price (USD)', 0, 1000000],
  quantity: ['Quantity', 1, 10000],
  tax: ['Tax (%)', 0, 100]
};

export function settings() {
  const members = readWorkspace().members;
  const labels = {
    width: [
      'Width',
      [
        ['full', 'Full width'],
        ['half', 'Half width'],
        ['third', 'One third']
      ]
    ],
    channel: ['Channel', [['all', 'All'], ...CHANNELS.map(item => [item.key, item.label])]],
    period: [
      'Period',
      [
        ['week', 'Latest week'],
        ['prior', 'Previous week']
      ]
    ],
    member: ['Member', members.map(item => [item.id, item.name])],
    project: ['Project', [['all', 'All'], ...readProjects().map(item => [item.id, item.name])]],
    category: ['Calendar', [['all', 'All'], ...Object.entries(CATEGORIES)]],
    question: ['Question', 'text', 120],
    choices: ['One option per line', 'textarea', 400],
    pairs: ['One title | description per line', 'textarea', 1200],
    deadline: ['Target date', 'date', 10],
    finished: ['End message', 'text', 100]
  };
  for (const [key, [label, min, max]] of Object.entries(numeric)) {
    labels[key] = [
      label,
      'number',
      12,
      { min, max, step: key === 'quantity' ? 1 : 0.01, required: true }
    ];
  }
  const defaults = {
    width: 'full',
    period: 'week',
    channel: 'all',
    project: 'all',
    category: 'all',
    member: members[0].id,
    price: '49',
    quantity: '3',
    tax: '10',
    current: '650',
    target: '1000',
    question: t('Which area should we improve?'),
    choices: ['Delivery', 'Support', 'Pricing'].map(key => t(key)).join('\n'),
    pairs: [
      [t('Delivery'), t('Orders arrive in three to five days.')],
      [t('Support'), t('Our team answers questions on weekdays.')]
    ]
      .map(parts => parts.join(' | '))
      .join('\n'),
    deadline: shiftDay(localDate(new Date()), 30),
    finished: t('Time is up')
  };
  return { labels, defaults };
}

function control(label) {
  const node = el('button', adapter.secondary, label);
  node.type = 'button';
  return node;
}

function calculator(title, values) {
  const { kind } = values;
  const invoice = kind === 'invoice';
  const fields = (invoice ? ['price', 'quantity', 'tax'] : ['target', 'current']).map(key => {
    const [label, min, max] = numeric[key];
    return field(label, key, values[key], 'number', {
      min,
      max,
      step: key === 'quantity' ? 1 : 0.01,
      required: true,
      defaultValue: values[key]
    });
  });
  const result = invoice ? 'Total (USD)' : kind === 'budget' ? 'Remaining (USD)' : 'Progress';
  const meter = el('progress', 'tool-bar');
  meter.setAttribute('aria-label', title);
  return interactive(
    card(
      title,
      row(...fields),
      invoice ? null : meter,
      el('div', 'pb-pair', muted(result), el('output', 'tool-metric'))
    ),
    kind
  );
}

function lines(value) {
  return value
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
}

function content(title, { kind, pairs, question, choices }) {
  if (kind === 'poll') {
    const answers = lines(choices).map(label => {
      const meter = el('progress', 'tool-bar');
      meter.setAttribute('aria-label', label);
      meter.value = 0;
      return el(
        'div',
        'pb-series',
        el('div', 'pb-pair', control(label), el('output', '', '0')),
        meter
      );
    });
    return answers.length
      ? interactive(
          card(title, el('strong', '', question), ...answers, muted('Votes reset on reload.')),
          kind
        )
      : card(title, muted('No results'));
  }
  const pages = lines(pairs).map(line => {
    const [name, ...description] = line.split('|');
    return [name.trim(), description.join('|').trim()];
  });
  if (!pages.length) return card(title, muted('No results'));
  if (kind === 'faq') {
    return card(
      title,
      ...pages.map(([name, text]) =>
        el('details', '', el('summary', '', name), el('p', 'tool-note', text))
      )
    );
  }
  return interactive(
    card(
      title,
      row(...pages.map(([name]) => control(name))),
      ...pages.map(([, text]) => el('p', 'pb-pane tool-note', text))
    ),
    kind
  );
}

function ranked(rows, key, weight = () => 1) {
  const groups = new Map();
  for (const item of rows) {
    const name = key(item);
    groups.set(name, (groups.get(name) || 0) + weight(item));
  }
  return Array.from(groups).sort((a, b) => b[1] - a[1]);
}

function sales(title, values, progress) {
  const { kind, limit } = values;
  const data = getReport(values);
  const caption = muted(data.start + ' – ' + data.end);
  if (kind === 'channels') {
    return card(
      title,
      caption,
      ...data.channels.map(item =>
        progress(
          t(item.label),
          item.revenueCents,
          data.revenueCents,
          money(item.revenueCents / 100)
        )
      )
    );
  }
  if (kind === 'trend') {
    const maximum = Math.max(1, ...data.days.map(day => day.revenueCents));
    const graph = el('div', 'pb-trend');
    for (const day of data.days) {
      const label = formatDate(day.date, { weekday: 'short', timeZone: 'UTC' });
      const amount = money(day.revenueCents / 100);
      const bar = el('span');
      bar.style.height = (day.revenueCents / maximum) * 100 + '%';
      const column = el('div', '', el('div', '', bar), muted(label));
      column.title = label + ' · ' + amount;
      graph.append(column);
    }
    graph.setAttribute('aria-hidden', 'true');
    return card(
      title,
      caption,
      el('strong', 'tool-metric', money(data.revenueCents / 100)),
      graph,
      el(
        'details',
        '',
        el('summary', '', t('Daily sales')),
        table(
          ['Date', 'Amount'],
          data.days.map(day => [day.date, money(day.revenueCents / 100)])
        )
      )
    );
  }
  const products = kind === 'products';
  const rows = ranked(
    data.rows,
    item => (products ? item.product : item.customer),
    item => item.amountCents
  );
  return card(
    title,
    caption,
    table(
      [products ? 'Product' : 'Customer', 'Amount'],
      rows.slice(0, limit).map(([name, cents]) => [name, money(cents / 100)])
    )
  );
}

function tasks(title, { kind, project, limit }, progress) {
  const items = readTasks().filter(task => project === 'all' || project === task.projectId);
  const { members } = readWorkspace();
  const assignee = item => t(taskAssigneeName(item.assigneeId, members));
  if (kind === 'workload') {
    const rows = ranked(
      items.filter(item => !item.completed),
      assignee
    ).slice(0, limit);
    return card(
      title,
      muted('Open tasks'),
      ...(rows.length
        ? rows.map(([name, count]) => progress(name, count, rows[0][1], number(count)))
        : [muted('No results')])
    );
  }
  const columns = Object.entries(STAGES).map(([key, name]) => {
    const column = items.filter(item => (item.stage || (item.completed ? 'done' : 'todo')) === key);
    return el(
      'section',
      'tool-stack',
      el('strong', '', t(name) + ' · ' + number(column.length)),
      ...column
        .slice(0, limit)
        .map(item => el('div', 'pb-entry', el('strong', '', item.title), muted(assignee(item))))
    );
  });
  return card(title, el('div', 'tool-grid', ...columns));
}

function team(title, { kind, member, limit }) {
  const { members, activity } = readWorkspace();
  if (kind === 'profile') {
    const person = members.find(item => item.id === member);
    if (!person) return card(title, muted('No results'));
    return card(
      title,
      el('strong', 'tool-metric', person.name),
      muted(person.email),
      row(
        el('span', 'tool-chip', t(person.role)),
        el('span', '', t(person.department)),
        muted(person.status)
      )
    );
  }
  if (kind === 'departments') {
    const rows = ranked(members, item => t(item.department) || '—');
    return card(title, table(['Department', 'Members'], rows.slice(0, limit)));
  }
  if (kind === 'activity') {
    return timeline(
      title,
      activity.slice(0, limit).map(item => [item.at, item.message])
    );
  }
  const output = el('output', 'tool-muted', t('No results'));
  output.hidden = true;
  return interactive(
    card(
      title,
      field('Search', 'lookup', '', 'search'),
      table(
        ['Name', 'Department', 'Role'],
        members.slice(0, limit).map(item => [item.name, t(item.department), t(item.role)])
      ),
      output
    ),
    kind
  );
}

function timeline(title, events) {
  const entries = events.map(([date, text]) => {
    const time = el(
      'time',
      'tool-muted',
      formatDate(date, {
        dateStyle: 'medium',
        ...(date.includes('T') ? { timeStyle: 'short' } : { timeZone: 'UTC' })
      })
    );
    time.dateTime = date;
    return el('div', 'pb-entry', time, el('strong', '', text));
  });
  return card(title, ...(entries.length ? entries : [muted('No results')]));
}

export function widget(title, values, progress) {
  const { kind, deadline, finished, category, limit } = values;
  switch (kind) {
    case 'trend':
    case 'channels':
    case 'products':
    case 'customers':
      return sales(title, values, progress);
    case 'goal':
    case 'invoice':
    case 'budget':
      return calculator(title, values);
    case 'workload':
    case 'board':
      return tasks(title, values, progress);
    case 'activity':
    case 'profile':
    case 'departments':
    case 'lookup':
      return team(title, values);
    case 'poll':
    case 'faq':
    case 'tabs':
      return content(title, values);
    case 'timeline':
      return timeline(
        title,
        readEvents()
          .filter(item => category === 'all' || item.category === category)
          .slice(0, limit)
          .map(item => [item.start, item.title])
      );
    case 'countdown': {
      const time = el(
        'time',
        'tool-muted',
        formatDate(deadline, { dateStyle: 'long', timeZone: 'UTC' })
      );
      time.dateTime = deadline;
      const output = el('output', 'tool-metric');
      output.dataset.finished = finished;
      output.dataset.days = t('days');
      output.setAttribute('aria-live', 'off');
      return interactive(card(title, time, output), kind);
    }
    default:
      throw new Error(t('Unknown component'));
  }
}
