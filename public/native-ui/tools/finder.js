import './tool-labels.js';
import { adapter, t, el, button, row, url, read, write } from './core.js';
import { localLink, dashboard } from './links.js';
import pages from './pages.js';

import { registered } from './registered.js';

const tools = {
  focus: 'Client milestones',
  starter: 'Starter pages',
  ...Object.fromEntries(Object.entries(registered).map(([id, item]) => [id, item.title])),
  customize: 'Customize dashboard',
  templates: 'Page templates',
  report: 'Reports',
  analyst: 'AI analyst',
  projects: 'Projects',
  team: 'Team settings',
  billing: 'Billing',
  sales: 'Sales report',
  usage: 'Usage',
  automations: 'Automations',
  'api-adapters': 'API adapters',
  theme: 'Theme customizer',
  calendar: 'Calendar',
  email: 'Inbox',
  compose: 'Compose',
  chat: 'Chat'
};

function normalize(text) {
  return String(text)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function pageIndex() {
  const links = new Map(Object.entries(pages));
  links.set(url('templates', { catalog: '1' }), 'Component library');
  links.set(url('projects', { view: 'timeline' }), 'Timeline');
  for (const [tool, title] of Object.entries(tools)) {
    const target = adapter.destinations[tool] || url(tool);
    if (!links.has(target)) links.set(target, title);
    // Boards, calendars and reports can also be opened from individual records.
    if (
      location.pathname === dashboard.pathname &&
      new URLSearchParams(location.search).get('tool') === tool
    ) {
      links.set(url(tool), title);
    }
  }
  return [...links].map(([href, title]) => ({
    group: 'Pages',
    title: t(title),
    href: localLink(href),
    keywords: title + ' ' + href.split('.')[0]
  }));
}

function currentPage() {
  const current = new URL(location.href);
  if (current.pathname.endsWith('/')) current.pathname += 'index.html';
  const tool = current.pathname === dashboard.pathname && current.searchParams.get('tool');
  current.search = '';
  current.hash = '';
  if (tool && Object.hasOwn(tools, tool)) current.searchParams.set('tool', tool);
  return current.href;
}

function readPins() {
  const saved = read('pins', []);
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved)].filter(key => typeof key === 'string').slice(0, 100);
}

function relative(href) {
  return href.slice(new URL('.', dashboard).href.length);
}

function matches(entries, query) {
  const groups = new Map();
  const terms = normalize(query).split(' ');
  const seen = new Set();
  for (const entry of entries) {
    if (!entry || !entry.title) continue;
    const href = localLink(entry.href);
    if (!href || seen.has(href)) continue;
    const label = t(entry.group || 'Records');
    const words = normalize(
      [entry.title, entry.detail, entry.keywords, label, entry.group].join(' ')
    );
    if (!terms.every(term => words.includes(term))) continue;
    const group = groups.get(label) || [];
    const title = normalize(entry.title);
    const score =
      title === normalize(query)
        ? 3
        : title.startsWith(normalize(query))
          ? 2
          : terms.every(term => title.includes(term))
            ? 1
            : 0;
    group.push({ ...entry, href, score });
    groups.set(label, group);
    seen.add(href);
  }
  const sorted = [...groups].map(([label, rows]) => [
    label,
    rows.sort((a, b) => b.score - a.score).slice(0, 6)
  ]);
  return sorted.sort((a, b) => b[1][0].score - a[1][0].score);
}

export function openFinder(query) {
  const existing = document.querySelector('.flow-finder[open]');
  if (existing) {
    existing.querySelector('input').focus();
    return;
  }
  const previous = document.activeElement;
  const dialog = el('dialog', 'native-tools flow-finder ' + adapter.card);
  dialog.setAttribute('translate', 'no');
  dialog.setAttribute('aria-label', t('Search records and pins'));
  const search = el('input', adapter.input);
  search.type = 'search';
  search.maxLength = 100;
  search.placeholder = t('Find a page, person, order or message');
  search.setAttribute('aria-label', t('Search records and pins'));
  search.setAttribute('autocomplete', 'off');
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-controls', 'flow-options');
  search.setAttribute('aria-expanded', 'true');
  search.setAttribute('aria-autocomplete', 'list');
  search.value = query.slice(0, 100);
  const close = button('Close', () => dialog.close());
  const title = el('strong', 'flow-title', t('Search records and pins'));
  const results = el('div', 'flow-results');
  results.id = 'flow-options';
  results.setAttribute('role', 'listbox');
  results.setAttribute('aria-label', t('Results'));
  const status = el('span', 'flow-status');
  status.setAttribute('role', 'status');
  const current = currentPage();
  const key = relative(current);
  const index = pageIndex();
  const byKey = new Map(index.map(entry => [relative(entry.href), entry]));
  // Resolve tool pins even when another page normally handles that action.
  for (const [id, label] of Object.entries(tools)) {
    byKey.set(url(id), { title: t(label), href: localLink(url(id)) });
  }
  let options = [];
  let active = -1;
  let revision = 0;
  let timer;
  let records;
  const pin = button('', () => {
    const saved = readPins();
    write(
      'pins',
      saved.includes(key) ? saved.filter(p => p !== key) : [key, ...saved].slice(0, 100)
    );
    render();
  });
  pin.classList.add('flow-pin');
  pin.hidden = !byKey.has(key);
  const controls = row(pin, close);
  const header = el('div', 'flow-top', title, controls);
  const identity = el(
    'span',
    'flow-identity',
    el('span', 'flow-keys', '↑ ↓  ' + t('Navigate') + '  ·  ↵  ' + t('Open')),
    adapter.name
  );
  dialog.append(header, search, results, el('div', 'flow-bottom', status, identity));
  function select(index, scroll = true) {
    options[active]?.setAttribute('aria-selected', 'false');
    active = index;
    const node = options[active];
    if (!node) {
      search.removeAttribute('aria-activedescendant');
      return;
    }
    node.setAttribute('aria-selected', 'true');
    search.setAttribute('aria-activedescendant', node.id);
    if (scroll) node.scrollIntoView({ block: 'nearest' });
  }
  function display(groups, loading = false) {
    options = [];
    active = -1;
    const sections = [];
    for (const [group, entries] of groups) {
      if (!entries.length) continue;
      const list = el('div', 'flow-group', el('div', 'flow-label', group));
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', group);
      for (const entry of entries) {
        const node = el('a', 'flow-result', el('span', '', String(entry.title).slice(0, 180)));
        node.href = entry.href;
        if (entry.detail)
          node.append(el('small', '', String(entry.detail).replace(/\s+/g, ' ').slice(0, 160)));
        node.id = 'flow-option-' + options.length;
        node.setAttribute('role', 'option');
        node.setAttribute('aria-selected', 'false');
        node.tabIndex = -1;
        options.push(node);
        list.append(node);
      }
      sections.push(list);
    }
    if (!sections.length)
      sections.push(el('p', 'flow-empty', t(loading ? 'Searching…' : 'No results')));
    results.replaceChildren(...sections);
    results.scrollTop = 0;
    status.textContent = loading ? t('Searching…') : t('Results') + ' · ' + options.length;
    results.setAttribute('aria-busy', String(loading));
    select(options.length ? 0 : -1, false);
  }
  function render() {
    clearTimeout(timer);
    const version = ++revision;
    const q = search.value.trim();
    const pins = readPins();
    pin.textContent = t(pins.includes(key) ? 'Unpin this page' : 'Pin this page');
    pin.setAttribute('aria-pressed', String(pins.includes(key)));
    const pinned = pins.map(p => byKey.get(p)).filter(Boolean);
    if (!q) {
      const popular = [
        'index.html',
        url('customize'),
        url('report'),
        url('analyst'),
        url('templates'),
        adapter.destinations.projects || url('projects'),
        adapter.destinations.email || url('email')
      ];
      const quick = popular
        .filter(p => !pins.includes(p))
        .map(p => byKey.get(p))
        .filter(Boolean);
      display([
        [t('Pinned pages'), pinned],
        [t('Quick links'), quick]
      ]);
      return;
    }
    const group = matches(index, q);
    display(group, q.length >= 2);
    if (q.length < 2) return;
    timer = setTimeout(async () => {
      records ||= import('./records.js').then(module => module.records());
      const [common, native] = await Promise.allSettled([
        records,
        Promise.resolve().then(() => window.dashboardRecords?.(q))
      ]);
      if (revision !== version || !dialog.open) return;
      const list = response => (Array.isArray(response.value) ? response.value : []);
      display(matches([...list(native), ...list(common), ...index], q));
      if (common.status === 'rejected' || native.status === 'rejected')
        status.textContent = t('Some records are unavailable.');
    }, 100);
  }
  search.addEventListener('input', render);
  search.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && options.length) {
      event.preventDefault();
      select((active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (event.key === 'Enter' && options[active]) {
      event.preventDefault();
      options[active].click();
    }
  });
  function refresh() {
    records = null;
    render();
  }
  window.addEventListener('storage', refresh);
  dialog.addEventListener(
    'close',
    () => {
      clearTimeout(timer);
      window.removeEventListener('storage', refresh);
      dialog.remove();
      previous?.focus?.({ preventScroll: true });
    },
    { once: true }
  );
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  render();
  search.focus();
  search.select();
}
