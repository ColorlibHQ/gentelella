import {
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
  url,
  csv,
  notice,
  write,
  read,
  params
} from './core.js';

export function render({ content, actions }, model) {
  const panel = el('div', 'tool-stack');
  const search = field(
    'Search',
    model.secondary ? 'task-query' : 'query',
    params.get('q') || '',
    'search',
    { maxLength: 100 }
  );
  const result = el('div');
  const status = el('span', 'tool-muted');
  status.setAttribute('role', 'status');
  const filters = row(search, ...(model.filters || []));
  const controls = row();
  let selected = [];
  function draw() {
    const records = model.rows();
    const q = search.querySelector('input').value.toLowerCase().trim();
    selected = records.filter(record =>
      record.cells.some(x => String(x).toLowerCase().includes(q))
    );
    result.replaceChildren(...model.summary(selected));
    result.hidden = !result.childElementCount;
    const previous = document.activeElement;
    const ref = previous?.closest('[data-focus-id]')?.dataset.focusId;
    const name = previous?.name;
    const rows = selected.map(record => {
      const tools = row(...model.controls(record));
      tools.dataset.focusId = record.id;
      return [...record.cells, tools];
    });
    panel.replaceChildren(table([...model.columns, 'Actions'], rows));
    const data = panel.querySelector('table');
    data.setAttribute('aria-label', t(model.title));
    for (const tr of data.tBodies[0].rows) {
      if (tr.cells.length > 1)
        model.columns.forEach((column, i) => {
          tr.cells[i].dataset.heading = t(column);
        });
    }
    if (ref) {
      const item = [...panel.querySelectorAll('[data-focus-id]')].find(
        x => x.dataset.focusId === ref
      );
      const control = [...(item?.querySelectorAll('button,select,input') || [])].find(
        x => x.name === name
      );
      (control || search.querySelector('input')).focus({ preventScroll: true });
    }
    controls.replaceChildren(...(model.actions?.(selected) || []));
  }
  function update(fn) {
    try {
      fn();
      draw();
      status.textContent = t('Saved in this browser');
    } catch (error) {
      notice(content, error.message, true);
    }
  }
  model.update = update;
  if (!model.secondary)
    actions.prepend(
      link('Reports', url('report')),
      button(
        'Export CSV',
        () => csv('selection', [model.columns.map(x => t(x)), ...selected.map(item => item.cells)]),
        true
      )
    );
  filters.addEventListener('input', draw);
  content.append(
    result,
    card(
      model.secondary ? model.title : '',
      model.secondary ? null : muted('Local demo using sample records.'),
      filters,
      row(controls, status),
      panel
    )
  );
  draw();
}

export function edit(label, value, type, change, attrs = {}) {
  const holder = field(label, 'value', value, type, attrs);
  const control = holder.querySelector('input,select');
  control.setAttribute('aria-label', label);
  control.addEventListener('change', () => {
    if (control.reportValidity()) change(control.value);
  });
  return control;
}

export function patch(key, id, value) {
  write(key, { ...read(key, {}), [id]: value });
}

export {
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
  url,
  csv,
  notice,
  write,
  read,
  params
};
