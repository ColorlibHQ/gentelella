// UI primitives use the host dashboard's own classes, typography and theme.
import adapter from './host.js';
export { adapter };
export const params = new URLSearchParams(location.search);
export const page = params.get('tool');
export const home = 'index.html';
export const destinations = adapter.destinations;
export const url = (tool, extra = {}) => 'index.html?' + new URLSearchParams({ tool, ...extra });
export const target = key => destinations[key] || url(key);
export const ref = key => adapter.slug + '-tools-v1:' + key;
export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(ref(key))) ?? fallback; } catch { return fallback; }
}
export function write(key, data) {
  try { localStorage.setItem(ref(key), JSON.stringify(data)); }
  catch { throw new Error(t('Browser storage is unavailable.')); }
}
export function t(value, vars = {}) {
  const pos = { es: 0, ar: 1 }[document.documentElement.lang];
  const source = String(value ?? '');
  const entry = window.legacyLabels?.[source.toLowerCase().trim().replace(/’/g, "'")];
  const text = entry?.[pos] || source;
  return text.replace(/\{(\w+)\}/g, (original, name) => Object.hasOwn(vars, name) ? vars[name] : original);
}
export const el = (tag, cls = '', ...items) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const child of items) if (child != null) node.append(child);
  return node;
};
export const row = (...items) => el('div', 'tool-actions', ...items);
export const grid = (...items) => el('div', 'tool-grid', ...items);
export const muted = value => el('span', 'tool-muted', t(value));
export const heading = title => el('h2', adapter.heading + ' tool-section', t(title));
export const card = (title, ...items) => el('section', adapter.card + ' tool-card',
  el('div', adapter.body + ' tool-body', title ? heading(title) : null, ...items));
export const metric = (title, value, caption) => card('', muted(title), el('strong','tool-metric', String(value)), caption ? muted(caption) : null);
export function link(label, href, primary = false) {
  const node = el('a', primary ? adapter.primary : adapter.secondary, t(label));
  node.href = href;
  return node;
}
export function notice(container, message, error = false) {
  let output = container.querySelector(':scope > .tool-notice');
  if (!output) {
    output = el('div','tool-notice');
    container.append(output);
  }
  output.setAttribute('role', error ? 'alert' : 'status');
  output.textContent = t(message);
  output.hidden = !message;
}
export function run(node, fn) {
  return async event => {
    event.preventDefault();
    try { await fn(event); }
    catch (error) {
      notice(node.closest('form,.tool-body,.native-tools') || document.body, error.message, true);
    }
  };
}
export function button(text, fn, primary = false) {
  const control = el('button', primary ? adapter.primary : adapter.secondary, t(text));
  control.type = fn ? 'button' : 'submit';
  if (fn) control.addEventListener('click', run(control, fn));
  return control;
}
export function field(caption, name, value = '', type = 'text', options = {}) {
  const select = Array.isArray(type);
  const control = el(select ? 'select' : type === 'textarea' ? 'textarea' : 'input', adapter.input);
  if (select) {
    for (const entry of type) {
      const [id, label] = Array.isArray(entry) ? entry : [entry, entry];
      control.add(new Option(t(label), id));
    }
  } else if (type !== 'textarea') control.type = type;
  control.name = name;
  control.value = value;
  Object.assign(control, options);
  return el('label', 'tool-field', el('span','',t(caption)),control);
}
export function form(fields, label, onSubmit) {
  const node = el('form','tool-form', ...fields, button(label, null, true));
  node.addEventListener('submit', run(node, async () => {
    const submit = node.querySelector('[type=submit]');
    if (submit.disabled) return;
    submit.disabled = true;
    try { await onSubmit(Object.fromEntries(new FormData(node)), node); }
    finally { submit.disabled = false; }
  }));
  return node;
}
export function dialog(title, content, cls = '') {
  const node = el('dialog','native-tools tool-dialog ' + cls);
  node.setAttribute('translate','no');
  node.setAttribute('aria-label', t(title));
  node.append(row(heading(title),button('Close', () => node.close())),content);
  document.body.append(node);
  node.addEventListener('close', () => node.remove(), { once:true });
  node.showModal();
  return node;
}
export function download(name, text, mime = 'text/plain') {
  const anchor = el('a');
  anchor.download = name;
  anchor.href = URL.createObjectURL(new Blob([text], { type: mime }));
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 20000);
}
export function csv(name, rows) {
  const quote = value => '"' + String(value).replace(/^[\s\uFEFF]*[=+@-]/, "'$&").replace(/"/g, '""') + '"';
  download(name + '.csv', '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}
export function table(columns, rows) {
  const tr = (tag, cells) => el('tr','', ...cells.map(cell => el(tag,'',cell)));
  const body = el('tbody','', ...rows.map(cells => tr('td', cells)));
  if (!rows.length) {
    const empty = el('td','',t('No results'));
    empty.colSpan = columns.length;
    body.append(el('tr','',empty));
  }
  return el('div','tool-table',el('table',adapter.table, el('thead','',tr('th',columns.map(key => t(key)))),body));
}
export function searchTable(title, columns, rows, name) {
  const wrap = card(title);
  const input = field('Search','query','','search');
  const results = el('div');
  const visible = () => {
    const query = input.querySelector('input').value.trim().toLowerCase();
    return rows.filter(cells => cells.join(' ').toLowerCase().includes(query));
  };
  const display = () => results.replaceChildren(table(columns, visible()));
  input.addEventListener('input', display);
  wrap.querySelector('.tool-body').append(row(input,button('Export CSV',() => csv(name,[columns,...visible()]))),results);
  display();
  return wrap;
}
