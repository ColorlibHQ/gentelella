import './builder-labels.js';
import { definitions as widgets, settings, widget } from './builder-widgets.js';
import { interactive } from './builder-runtime.js';
import { t, el, button, row, grid, card, metric, field, muted, table } from './core.js';
import * as native from './data/dashboard-report.js';
import { money } from './data/report-tools.js';
import { readWorkspace } from './data/workspace-store.js';
import { readTasks } from './data/task-store.js';
import { readProjects, STAGES } from './data/project-records.js';
import { readEvents, validDay } from './data/calendar-store.js';
import { createHttpAdapter, createWorkspaceAdapter } from './data/resource-adapters.js';

const resources = {
  orders: {
    title: 'Orders',
    columns: ['Order', 'Customer', 'Product', 'Date', 'Channel', 'Amount'],
    cells: item => [
      item.id,
      item.customer,
      item.product,
      item.date,
      item.channel,
      money(item.amountCents / 100)
    ]
  },
  tasks: {
    title: 'Tasks',
    columns: ['Task', 'Project', 'Assignee', 'Status', 'Due date'],
    cells: item => [
      item.title,
      item.project,
      item.assignee,
      t(STAGES[item.stage]),
      item.dueDate || '—'
    ]
  },
  members: {
    title: 'Members',
    columns: ['Name', 'Email', 'Department', 'Role', 'Status'],
    cells: item => [item.name, item.email, item.department, t(item.role), t(item.status)]
  }
};

// The builder and generated pages use identical validation and request policies.
export function resourceCard(kind, source = 'local', title = '', limit = Infinity) {
  if (!Object.hasOwn(resources, kind)) throw new Error(t('Choose orders, tasks or members.'));
  const resource = resources[kind];
  const api = source === 'http' ? createHttpAdapter() : createWorkspaceAdapter();
  const content = el('div', 'tool-stack');
  content.setAttribute('aria-live', 'polite');
  const block = card(title || resource.title, content);
  block.dataset.resource = kind;
  function show(state, ...children) {
    block.dataset.state = state;
    content.setAttribute('aria-busy', String(state === 'loading'));
    content.replaceChildren(...children);
    block.dispatchEvent(new Event('resourcechange', { bubbles: true }));
  }
  async function load() {
    show('loading', muted('Loading records…'));
    let items;
    try {
      items = await api.list(kind);
    } catch (error) {
      show('error', el('span', '', t(error.message)), row(button('Retry', load, true)));
      return;
    }
    if (items.length)
      show('ready', table(resource.columns, items.slice(0, limit).map(resource.cells)));
    else show('empty', muted('No results'), row(button('Retry', load)));
  }
  load();
  return block;
}

function progress(label, value, max, caption) {
  const meter = el('progress', 'tool-bar');
  meter.max = Math.max(1, max);
  meter.value = value;
  meter.setAttribute('aria-label', label);
  return el(
    'div',
    'pb-series',
    el('div', 'pb-pair', el('strong', '', label), el('span', '', caption)),
    meter
  );
}

function chart(data, limit) {
  const rows = data.rows.slice(0, limit);
  if (!rows.length) return [muted('No results')];
  // Completion is binary. Compare counts instead of drawing a bar per checkbox.
  const labels = new Map(data.options);
  if (labels.has('done') && labels.has('open')) {
    const complete = rows.filter(item => item.weight).length;
    return [
      progress(labels.get('done'), complete, rows.length, complete + ' / ' + rows.length),
      progress(
        labels.get('open'),
        rows.length - complete,
        rows.length,
        rows.length - complete + ' / ' + rows.length
      )
    ];
  }
  const max = Math.max(...rows.map(item => item.weight));
  return [
    muted(data.columns.at(-1)),
    ...rows.map(item => progress(item.cells[0], item.weight, max, item.cells.at(-1)))
  ];
}

function projects(limit) {
  const tasks = readTasks();
  const cards = readProjects()
    .slice(0, limit)
    .map(project => {
      const items = tasks.filter(task => task.projectId === project.id);
      const count = items.filter(task => task.completed).length;
      return progress(project.name, count, items.length, count + ' / ' + items.length);
    });
  return cards.length ? cards : [muted('No results')];
}

function checklist(value) {
  return value
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const check = el('input');
      check.type = 'checkbox';
      return el('label', 'pb-check', check, el('span', '', line));
    });
}

// Keep catalog examples, the page preview and both exports on one rendering path.
export function catalog() {
  const view = native.report();
  const extra = settings();
  const heading = native.title();
  const nativeFields = ['scope', 'limit'];
  const definitions = new Map([
    ['metrics', ['Summary cards', ['scope']]],
    ['records', [heading, nativeFields]],
    ['chart', [heading + ' · ' + t('Bar chart'), nativeFields]],
    ['insight', [heading + ' · ' + t('Highlights'), ['scope']]],
    ['stat', ['Metric card', ['scope', 'stat']]],
    ['directory', ['Directory', ['limit']]],
    ['form', ['Contact form', ['submit']]],
    ['list', ['Task list', ['lines']]],
    ['progress', ['Project progress', ['limit']]],
    ['agenda', ['Agenda', ['limit']]],
    ['note', ['Notice', ['text']]],
    ['details', ['Expandable note', ['text']]],
    ...widgets,
    ...Object.entries(resources).map(([id, resource]) => [
      id,
      [resource.title, ['source', 'limit']]
    ])
  ]);
  const defaults = {
    ...extra.defaults,
    heading: '',
    scope: '*',
    stat: '0',
    limit: '10',
    source: 'local',
    submit: t('Submit'),
    lines: ['Review orders', 'Check inventory', 'Prepare report'].map(text => t(text)).join('\n'),
    text: view.summary
  };
  const labels = {
    ...extra.labels,
    heading: ['Heading', 'text', 100],
    scope: ['Filter', [['*', 'Dashboard filter'], ...view.options]],
    stat: ['Metric', view.stats.map(([name], index) => [String(index), name])],
    limit: ['Maximum rows', ['3', '5', '10', '20', '50']],
    source: [
      'Data source',
      [
        ['local', 'Local data'],
        ['http', 'HTTP']
      ]
    ],
    submit: ['Button text', 'text', 50],
    lines: ['One task per line', 'textarea', 800],
    text: ['Content', 'textarea', 800]
  };
  function name(kind) {
    return t(definitions.get(kind)[0]);
  }
  function options(kind) {
    return ['heading', 'width', ...definitions.get(kind)[1]];
  }
  function normalize(value) {
    // Older pages stored only the component key.
    const kind = typeof value === 'string' ? value : value?.kind;
    if (!definitions.has(kind)) return null;
    // An inserted countdown keeps its date when the page is opened later.
    const block = kind === 'countdown' ? { kind, deadline: defaults.deadline } : { kind };
    for (const key of options(kind)) {
      const [, type, max, range] = labels[key];
      const input = value[key];
      if (typeof input !== 'string') continue;
      if (
        Array.isArray(type) &&
        !type.some(option => (Array.isArray(option) ? option[0] : option) === input)
      )
        continue;
      if (type === 'date' && !validDay(input)) continue;
      if (
        type === 'number' &&
        (!/^\d+(?:\.\d{1,2})?$/.test(input) ||
          Number(input) < range.min ||
          Number(input) > range.max ||
          (range.step === 1 && !Number.isInteger(Number(input))))
      )
        continue;
      if (['pairs', 'choices', 'lines'].includes(key) && input.split('\n').length > 30) continue;
      block[key] = input.slice(0, max);
    }
    return block;
  }
  function controls(block) {
    return options(block.kind).map(key => {
      const [label, type, maxLength, range] = labels[key];
      return field(label, key, block[key] ?? defaults[key], type, {
        ...range,
        ...(type === 'date' ? { required: true, max: '9999-12-31' } : {}),
        ...(maxLength && ['text', 'textarea'].includes(type) ? { maxLength } : {}),
        ...(key === 'heading' ? { placeholder: name(block.kind) } : {})
      });
    });
  }
  function render(block) {
    const values = { ...defaults, ...block };
    const { kind, scope, source } = values;
    const title = values.heading.trim() || name(kind);
    const limit = Number(values.limit);
    const data = scope === '*' ? view : native.report(scope);
    switch (kind) {
      case 'metrics':
        return el(
          'section',
          'tool-stack',
          values.heading.trim() ? el('strong', '', title) : null,
          grid(...data.stats.map(entry => metric(...entry)))
        );
      case 'records':
        return card(
          title,
          el('p', 'tool-note', data.summary),
          table(
            data.columns,
            data.rows.slice(0, limit).map(item => item.cells)
          )
        );
      case 'chart':
        return card(title, ...chart(data, limit));
      case 'insight':
        return card(title, el('p', 'tool-note', data.summary));
      case 'stat': {
        const [label, value, caption] = data.stats[Number(values.stat)] || data.stats[0];
        return metric(values.heading.trim() || label, value, caption);
      }
      case 'form': {
        const output = el('output', 'tool-notice', t('Preview only. No data was sent.'));
        output.hidden = true;
        return interactive(
          card(
            title,
            el(
              'form',
              'tool-form',
              field('Name', 'name', '', 'text', { required: true }),
              field('Email', 'email', '', 'email', { required: true }),
              button(values.submit.trim() || t('Submit'), null, true),
              output
            )
          ),
          kind
        );
      }
      case 'directory':
        return card(
          title,
          table(
            ['Name', 'Role'],
            readWorkspace()
              .members.slice(0, limit)
              .map(member => [member.name, t(member.role)])
          )
        );
      case 'list':
        return card(title, ...checklist(values.lines));
      case 'progress':
        return card(title, ...projects(limit));
      case 'agenda': {
        const events = readEvents().slice(0, limit);
        return card(
          title,
          events.length
            ? table(
                ['Date', 'Event'],
                events.map(item => [item.start.replace('T', ' '), item.title])
              )
            : muted('No results')
        );
      }
      case 'note':
        return card(title, el('p', 'tool-notice tool-note', values.text));
      case 'details':
        return card(
          '',
          el('details', '', el('summary', '', title), el('p', 'tool-note', values.text))
        );
      default:
        return Object.hasOwn(resources, kind)
          ? resourceCard(kind, source, title, limit)
          : widget(title, values, progress);
    }
  }
  function validate(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const block = normalize(raw);
    if (
      !block ||
      Object.keys(raw).some(key => !Object.hasOwn(block, key) || block[key] !== raw[key])
    )
      return null;
    for (const key of ['pairs', 'choices', 'lines']) {
      if (!(key in block)) continue;
      const entries = block[key].split('\n').filter(line => line.trim());
      if (
        !entries.length ||
        (key === 'pairs' && entries.some(line => !/^[^|]+\|.+$/.test(line.trim())))
      )
        return null;
    }
    return block;
  }
  function display(block) {
    const node = render(block);
    node.dataset.width = block.width || 'full';
    return node;
  }
  return {
    name,
    normalize,
    validate,
    controls,
    render: display,
    kinds: [...definitions.keys()].map(kind => [kind, name(kind)])
  };
}
