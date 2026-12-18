import './tool-labels.js';
import { adapter, t, el, link, row, url, home, page, read, notice, params } from './core.js';

import { registered } from './registered.js';

const tools = {
  focus: ['Client milestones', 'focus'],
  starter: ['Starter pages', 'starter'],
  ...Object.fromEntries(
    Object.entries(registered).map(([id, item]) => [id, [item.title, 'starter']])
  ),
  analyst: ['AI analyst', 'reports'],
  report: ['Reports', 'reports'],
  sales: ['Sales report', 'reports'],
  customize: ['Dashboard builder', 'layout'],
  theme: ['Theme customizer', 'layout'],
  templates: ['Page templates', 'layout'],
  'api-adapters': ['API adapters', 'manage'],
  projects: ['Projects', 'projects'],
  calendar: ['Calendar', 'projects'],
  email: ['Inbox', 'messages'],
  compose: ['Compose', 'messages'],
  chat: ['Chat', 'messages'],
  team: ['Team settings', 'manage'],
  billing: ['Billing', 'billing'],
  usage: ['Usage', 'manage'],
  automations: ['Automations', 'manage']
};
const loaders = {
  focus: () => import('./focus.js'),
  billing: () => import('./billing.js'),
  starter: () => import('./starter.js'),
  reports: () => import('./reports.js'),
  layout: () => import('./layout.js'),
  projects: () => import('./projects.js'),
  messages: () => import('./messages.js'),
  manage: () => import('./manage.js')
};
function widgets(mount) {
  return Array.from(mount.querySelectorAll(adapter.widgets), (node, id) => {
    // Bootstrap rows, nested rows in Notika and SRTdash, and the original
    // CSS grids in Kiaalap and Gentelella all retain their existing children.
    const group = node.matches('.row,.dashboard-grid')
      ? node
      : node.querySelector('.row,.dashboard-grid');
    const columns = group
      ? [...group.children].filter(child => !child.matches('script,style,template'))
      : [];
    return {
      id,
      node,
      group,
      columns,
      anchor: node.parentElement.insertBefore(document.createComment('widget'), node),
      title:
        node.dataset.widgetTitle ||
        node.querySelector('h2,h3,h4,h5,.card-title')?.textContent.trim() ||
        t('Section') + ' ' + (id + 1)
    };
  });
}
function apply(items) {
  const order = read('dashboard', {});
  const sorted = items
    .map(item => ({ ...item, rank: order?.[item.id]?.position ?? item.id }))
    .sort((a, b) => a.rank - b.rank);
  sorted.forEach(({ id, node, group, columns }, position) => {
    const slot = items[position].anchor;
    if (slot.parentNode === node.parentElement && slot.nextSibling !== node) slot.after(node);
    node.toggleAttribute('data-native-hidden', order?.[id]?.hidden === true);
    const sizes = order?.[id]?.widths;
    const sized = Array.isArray(sizes) && sizes.some(size => ['half', 'full'].includes(size));
    const grid = ['gentelella', 'kiaalap'].includes(adapter.slug);
    group?.toggleAttribute('data-layout-grid', sized && grid);
    group?.toggleAttribute('data-layout-row', sized && !grid);
    columns.forEach((column, i) => {
      const size = sizes?.[i];
      if (['half', 'full', 'hide'].includes(size)) column.dataset.layoutSize = size;
      else delete column.dataset.layoutSize;
    });
  });
  return sorted;
}
function extras(items) {
  const tray = el('div', 'native-tools layout-tray');
  tray.setAttribute('translate', 'no');
  let generation = 0;
  async function refresh() {
    const run = ++generation;
    const saved = read('dashboard', {});
    if (!Array.isArray(saved.widgets) || !saved.widgets.length) {
      tray.remove();
      return;
    }
    const last = items.at(-1).anchor.nextSibling;
    if (saved.placement === 'top') items[0].anchor.before(tray);
    else last.after(tray);
    try {
      const { cards } = await import('./layout-widgets.js');
      const nodes = await cards(saved.widgets);
      if (generation === run) tray.replaceChildren(...nodes);
    } catch (error) {
      if (generation === run) notice(tray, error.message, true);
    }
  }
  window.addEventListener('legacychange', refresh);
  return refresh;
}
export async function start() {
  const mount = document.querySelector(adapter.mount);
  if (!mount) return;
  // Opening a specific record must also work if its row is hidden in the saved layout.
  if (
    !page &&
    ['order', 'month', 'product', 'asset', 'chat', 'message', 'record'].some(key => params.has(key))
  )
    return;
  const items = widgets(mount);
  const live = ['customize', 'theme'].includes(page);
  const refresh = (!page || live) && items.length ? extras(items) : null;
  const layout = () => {
    const rows = apply(items);
    refresh?.();
    return rows;
  };
  if (localStorageAvailable()) layout();
  if (!Object.hasOwn(tools, page)) return;
  const [title, group] = tools[page];
  const host = el('section', 'native-tools');
  host.setAttribute('translate', 'no');
  host.dataset.tool = page;
  const actions = row(link(live ? 'Done' : 'Dashboard', home));
  const content = el('div', 'tool-content');
  const heading = el('h1', adapter.title + ' tool-title');
  heading.tabIndex = -1;
  const header = el('header', 'tool-head', heading, actions);
  if (!live)
    mount
      .querySelectorAll(adapter.hide)
      .forEach(item => item.setAttribute('data-native-hidden', ''));
  mount.prepend(host);
  host.append(header, content);
  function paint() {
    heading.textContent = t(title);
    document.title = t(title) + ' · ' + adapter.name;
    actions.replaceChildren(link(live ? 'Done' : 'Dashboard', home));
  }
  paint();
  try {
    const module = await loaders[group]();
    const render = () => {
      paint();
      content.replaceChildren();
      return module.render({ content, actions, layout, items, render });
    };
    await render();
    host.dataset.ready = 'true';
    window.addEventListener('legacychange', event => {
      if (event.detail.preview || host.lang === event.detail.lang) return;
      host.lang = event.detail.lang;
      if (!host.contains(document.activeElement) && !document.querySelector('.tool-dialog[open]'))
        render();
    });
    host.lang = document.documentElement.lang;
  } catch (error) {
    notice(content, error.message, true);
    content.append(link('Try again', url(page)));
  }
}
function localStorageAvailable() {
  return page === 'customize' || !!read('dashboard', null);
}
