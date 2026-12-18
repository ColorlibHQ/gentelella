import {
  t,
  el,
  field,
  row,
  button,
  card,
  form,
  muted,
  table,
  dialog,
  csv,
  read,
  write,
  notice,
  params,
  page,
  url
} from './core.js';

const text = cell => String(cell instanceof Node ? cell.textContent : (cell ?? ''));
const numeric = new Intl.Collator(document.documentElement.lang, {
  numeric: true,
  sensitivity: 'base'
});

// Compare local currency and number formats as amounts, while keeping
// dates, order numbers and names in their natural order.
const locale = document.documentElement.lang;
const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
const separator = kind => parts.find(part => part.type === kind)?.value;
function amount(value) {
  const clean = value
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .replace(/[\s\u061C\u200e\u200f%٪$€£¥]/gu, '')
    .replace(/USD|US/g, '')
    .replaceAll(separator('group') || ',', '')
    .replace(separator('decimal') || '.', '.');
  return /^-?\d+(?:\.\d+)?$/.test(clean) ? Number(clean) : NaN;
}

function check(label, checked, onChange) {
  const box = el('input', 'view-check');
  box.type = 'checkbox';
  box.setAttribute('aria-label', label);
  box.checked = checked;
  box.addEventListener('change', () => onChange(box.checked));
  return box;
}

// View links contain only display settings. Row selections live in this table instance.
export function savedTable({ name, title, columns, rows, bulk, initial = '', context = {} }) {
  const key = 'table-views-' + name;
  const saved = read(key, []);
  const views = Array.isArray(saved)
    ? saved.filter(v => typeof v?.title === 'string' && typeof v.query === 'string').slice(0, 30)
    : [];
  const all = columns.map((_, i) => i);
  const fields = all.filter(i => columns[i] !== 'Actions');
  const indices = (params.get('cols') || '')
    .split(',')
    .filter(s => /^\d+$/.test(s))
    .map(Number);
  const hidden = new Set(fields.filter(i => indices.length && !indices.includes(i)));
  if (hidden.size === fields.length) hidden.clear();
  let sort = fields.find(i => String(i) === params.get('sort')) ?? -1;
  let desc = params.get('dir') === 'desc';
  const query = field(
    'Search',
    'query',
    initial || (params.get('q') || '').slice(0, 120),
    'search',
    { maxLength: 120 }
  );
  const input = query.querySelector('input');
  const selected = new Set();
  const values = rows.map(cells => cells.map(text));
  const status = muted('');
  status.setAttribute('role', 'status');
  const output = el('div', 'view-table');
  const panel = card(title);
  panel.dataset.view = name;
  const body = panel.querySelector('.tool-body');
  function state() {
    // Whitelist the parent report filters. Never copy a token, a draft or an arbitrary path.
    const options = {};
    for (const k of [
      'scope',
      'period',
      'channel',
      'day',
      'model',
      'point',
      'departments',
      'productQuery',
      'lowOnly',
      'stockSort'
    ]) {
      if (params.has(k)) options[k] = params.get(k);
    }
    Object.assign(options, context);
    if (input.value) options.q = input.value;
    if (hidden.size) options.cols = fields.filter(i => !hidden.has(i)).join(',');
    if (sort >= 0) Object.assign(options, { sort, dir: desc ? 'desc' : 'asc' });
    return options;
  }
  function toLink(query) {
    const values = new URLSearchParams(query);
    values.delete('tool');
    return url(page, Object.fromEntries(values));
  }
  function viewMenu() {
    const group = row();
    if (views.length) {
      const fieldNode = field('Saved views', 'saved-view', '', [
        ['', 'Choose a view'],
        ...views.map((v, i) => [String(i), v.title])
      ]);
      const picker = fieldNode.querySelector('select');
      for (let i = 0; i < views.length; i++) picker.options[i + 1].textContent = views[i].title;
      const active = views.findIndex(v => v.query === new URLSearchParams(state()).toString());
      if (active >= 0) picker.value = String(active);
      picker.addEventListener('change', () => {
        if (picker.value !== '') location.assign(toLink(views[Number(picker.value)].query));
      });
      const remove = button('Delete view', () => {
        const pos = Number(picker.value);
        if (!views[pos] || !picker.value) return;
        const modal = dialog(
          'Delete view',
          row(
            el('strong', '', views[pos].title),
            button('Delete', () => {
              write(
                key,
                views.filter((_, i) => i !== pos)
              );
              views.splice(pos, 1);
              modal.close();
              refreshMenu();
            })
          )
        );
      });
      remove.disabled = active < 0;
      group.append(fieldNode, remove);
    }
    return group;
  }
  const menu = el('div');
  function refreshMenu() {
    menu.hidden = !views.length;
    menu.replaceChildren(viewMenu());
  }
  function save() {
    const modal = dialog(
      'Save view',
      form(
        [field('View name', 'view-name', '', 'text', { required: true, maxLength: 60 })],
        'Save',
        data => {
          const title = data['view-name'].trim();
          if (!title || views.some(v => v.title.toLowerCase() === title.toLowerCase()))
            throw new Error(t('Choose a unique name.'));
          if (views.length >= 30) throw new Error(t('Delete a view before saving another.'));
          const item = { title, query: new URLSearchParams(state()).toString() };
          write(key, [...views, item]);
          views.push(item);
          modal.close();
          refreshMenu();
          notice(body, 'Saved in this browser.');
        }
      )
    );
    modal.querySelector('input').focus();
  }
  async function share() {
    const value = new URL(toLink(new URLSearchParams(state())), location.href).href;
    try {
      await navigator.clipboard.writeText(value);
      notice(body, 'View link copied.');
    } catch {
      const modal = dialog(
        'Copy view link',
        field('Link', 'link', value, 'text', { readOnly: true })
      );
      modal.querySelector('input').select();
    }
  }
  function columnsMenu() {
    const next = new Set(hidden);
    const choices = fields.map(i =>
      el(
        'label',
        'tool-actions',
        check(t(columns[i]), !hidden.has(i), on => (on ? next.delete(i) : next.add(i))),
        t(columns[i])
      )
    );
    const modal = dialog(
      'Columns',
      form(choices, 'Apply', () => {
        if (next.size === fields.length) throw new Error(t('Keep one column visible.'));
        hidden.clear();
        next.forEach(i => hidden.add(i));
        if (hidden.has(sort)) sort = -1;
        modal.close();
        draw(true);
      })
    );
  }
  function visible() {
    const term = input.value.toLocaleLowerCase().trim();
    const ids = rows
      .map((_, i) => i)
      .filter(i => !term || fields.some(j => values[i][j].toLocaleLowerCase().includes(term)));
    if (sort >= 0) {
      const amounts = ids.map(i => amount(values[i][sort]));
      const byNumber = amounts.every(Number.isFinite);
      const numbers = new Map(ids.map((id, index) => [id, amounts[index]]));
      ids.sort(
        (a, b) =>
          (byNumber
            ? numbers.get(a) - numbers.get(b)
            : numeric.compare(values[a][sort], values[b][sort])) * (desc ? -1 : 1)
      );
    }
    return ids;
  }
  const pick = () => visible().filter(i => selected.has(i));
  function exportRows(ids) {
    const shown = fields.filter(i => !hidden.has(i));
    csv(name, [shown.map(j => t(columns[j])), ...ids.map(i => shown.map(j => values[i][j]))]);
  }
  const exportSome = button('Export selected', () => exportRows(pick()));
  const change = bulk && button('Change roles', () => bulk.review(pick()), true);
  const selection = row(status, exportSome, change);
  function draw(update = false) {
    if (update) {
      for (const k of ['q', 'cols', 'sort', 'dir', 'order', 'member']) params.delete(k);
      for (const [k, v] of Object.entries(state())) params.set(k, v);
      history.replaceState(null, '', '?' + params);
      refreshMenu();
    }
    const ids = visible();
    const indices = new Set(ids);
    for (const i of selected) if (!indices.has(i)) selected.delete(i);
    const shown = all.filter(i => !hidden.has(i));
    const grid = table(
      shown.map(i => columns[i]),
      ids.map(i => shown.map(j => rows[i][j]))
    );
    const selectAll = check(t('Select visible rows'), false, on => {
      ids.forEach(i => (on ? selected.add(i) : selected.delete(i)));
      boxes.forEach(box => {
        box.checked = on;
      });
      updateCount();
    });
    selectAll.disabled = !ids.length;
    function updateCount() {
      selectAll.checked = ids.length > 0 && selected.size === ids.length;
      selectAll.indeterminate = selected.size > 0 && !selectAll.checked;
      exportSome.disabled = !selected.size;
      if (change) change.disabled = !selected.size;
      status.textContent = t('{count} rows · {selected} selected', {
        count: ids.length,
        selected: selected.size
      });
    }
    const boxes = ids.map((i, n) => {
      const box = check(t('Select row') + ' · ' + values[i][0], selected.has(i), on => {
        if (on) selected.add(i);
        else selected.delete(i);
        updateCount();
      });
      const cells = grid.querySelector('tbody').rows[n].cells;
      cells[0].prepend(box);
      shown.forEach((column, index) => {
        if (index && fields.includes(column)) cells[index].dataset.heading = t(columns[column]);
      });
      return box;
    });
    grid.querySelectorAll('th').forEach((th, index) => {
      const i = shown[index];
      if (!fields.includes(i)) return;
      th.setAttribute('aria-sort', i === sort ? (desc ? 'descending' : 'ascending') : 'none');
      const control = button(t(columns[i]) + (i === sort ? (desc ? ' ↓' : ' ↑') : ' ↕'), () => {
        desc = i === sort && !desc;
        sort = i;
        draw(true);
        output
          .querySelector('th[aria-sort]:not([aria-sort=none]) button')
          ?.focus({ preventScroll: true });
      });
      control.className = 'view-sort';
      control.setAttribute('aria-label', t('Sort by') + ' ' + t(columns[i]));
      th.replaceChildren(control);
      if (index === 0) th.prepend(selectAll);
    });
    output.replaceChildren(grid);
    updateCount();
  }
  input.addEventListener('input', event => draw(event.isTrusted));
  body.append(
    row(
      query,
      button('Columns', columnsMenu),
      button('Save view', save),
      button('Copy view link', share),
      button('Export CSV', () => exportRows(visible()))
    ),
    menu,
    selection,
    output
  );
  refreshMenu();
  draw();
  return panel;
}
