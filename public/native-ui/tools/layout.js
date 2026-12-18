import {
  adapter,
  t,
  el,
  button,
  row,
  grid,
  card,
  field,
  notice,
  muted,
  dialog,
  link,
  url,
  page,
  write,
  read,
  download
} from './core.js';

const extras = new Map([
  ['summary', 'Dashboard summary'],
  ['milestones', 'Open milestones'],
  ['budget', 'AI spending'],
  ['unread', 'Unread mail'],
  ['agenda', 'Events from messages'],
  ['sales', 'Sales report']
]);
const sizes = [
  ['half', 'Half width'],
  ['full', 'Full width']
];
const original = 'original';

function cardLabel(column, i) {
  const title = Array.from(
    column.querySelectorAll(
      '.card-title,.m-card__title,.stat-label,.stats-card-label,.stat-card__label,.dashboard-card-title,.card-text,.header-title,.h6,h2,h3,h4,h5,h6,p,.text-white-50'
    )
  ).find(node => /\p{L}{2}/u.test(node.textContent));
  const label = title?.textContent.trim().replace(/\s+/g, ' ').slice(0, 55);
  return i + 1 + (label ? ' · ' + t(label) : '');
}

function customize({ items, layout, actions, content }) {
  const list = el('div', 'tool-stack layout-sections');
  const extraList = el('div', 'tool-grid layout-addons');
  const error = 'Choose a layout from this template.';
  const expanded = new Set();
  const past = [];
  const future = [];
  const defaults = () => ({
    sections: items.map(({ id }) => ({ id, hidden: false })),
    widgets: [],
    placement: 'bottom'
  });
  // Validate legacy row-only layouts and extended layouts before changing any DOM or storage.
  function validate({ sections, widgets = [], placement = 'bottom' }) {
    if (
      !Array.isArray(sections) ||
      sections.length !== items.length ||
      !sections.length ||
      new Set(sections.map(item => item?.id)).size !== items.length ||
      !Array.isArray(widgets) ||
      widgets.length > extras.size ||
      new Set(widgets.map(item => item?.id)).size !== widgets.length ||
      widgets.some(item => !extras.has(item?.id) || !['half', 'full'].includes(item.width)) ||
      !['top', 'bottom'].includes(placement)
    )
      throw new Error(t(error));
    const ordered = sections.map(({ id, hidden, widths }) => {
      if (!Number.isInteger(id) || !items[id] || typeof hidden !== 'boolean')
        throw new Error(t(error));
      const { columns } = items[id];
      if (widths === undefined) widths = columns.map(() => original);
      if (
        !Array.isArray(widths) ||
        widths.length !== columns.length ||
        widths.some(value => ![original, 'half', 'full', 'hide'].includes(value))
      )
        throw new Error(t(error));
      if (widths.length && widths.every(value => value === 'hide'))
        throw new Error(t('Keep one card visible in each section.'));
      return { id, hidden, widths };
    });
    if (ordered.every(item => item.hidden))
      throw new Error(t('Keep at least one section visible.'));
    return {
      sections: ordered,
      widgets: widgets.map(({ id, width }) => ({ id, width })),
      placement
    };
  }
  function load() {
    const saved = read('dashboard', {});
    try {
      return validate({
        sections: items
          .map(({ id }) => ({
            id,
            hidden: saved[id]?.hidden === true,
            widths: saved[id]?.widths
          }))
          .sort((a, b) => (saved[a.id]?.position ?? a.id) - (saved[b.id]?.position ?? b.id)),
        widgets: saved.widgets,
        placement: saved.placement
      });
    } catch {
      return validate(defaults());
    }
  }
  let state = load();
  const undo = button('Undo', () => apply(past.at(-1), 'undo'));
  const redo = button('Redo', () => apply(future.at(-1), 'redo'));
  function apply(next, mode, focus) {
    const data = validate(next);
    const order = { widgets: data.widgets, placement: data.placement };
    data.sections.forEach(({ id, hidden, widths }, position) => {
      order[id] = { position, hidden, widths };
    });
    write('dashboard', order);
    if (mode === 'undo') {
      past.pop();
      future.push(state);
    } else {
      past.push(state);
      if (past.length > 40) past.shift();
      if (mode === 'redo') future.pop();
      else future.length = 0;
    }
    state = data;
    layout();
    draw();
    if (focus) content.querySelector(focus)?.focus({ preventScroll: true });
    window.dispatchEvent(new Event('resize'));
  }
  function update(fn, focus) {
    const next = structuredClone(state);
    fn(next);
    apply(next, 'edit', focus);
  }
  function move(from, to) {
    if (to < 0 || to >= items.length || from === to) return;
    update(
      ({ sections }) => sections.splice(to, 0, sections.splice(from, 1)[0]),
      '[data-handle="' + to + '"]'
    );
    const target = list.children[to];
    target?.scrollIntoView({ block: 'nearest' });
  }
  let dragging = -1;
  function handle(index, title) {
    const grip = button('⠿', () => list.children[index]?.scrollIntoView({ block: 'nearest' }));
    grip.classList.add('layout-grip');
    grip.dataset.handle = index;
    grip.title = t('Drag or use the arrow keys to move') + ' · ' + t(title);
    grip.setAttribute('aria-label', grip.title);
    grip.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown Home End');
    grip.addEventListener('keydown', event => {
      const to = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: items.length - 1 }[
        event.key
      ];
      if (!Number.isInteger(to)) return;
      event.preventDefault();
      move(index, to);
    });
    grip.draggable = true;
    grip.addEventListener('dragstart', event => {
      dragging = index;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
      event.dataTransfer.setDragImage(grip.closest('.layout-line'), 20, 20);
    });
    grip.addEventListener('dragend', stopDrag);
    return grip;
  }
  function stopDrag() {
    dragging = -1;
    list.querySelector('[data-drop]')?.removeAttribute('data-drop');
  }
  list.addEventListener('dragover', event => {
    const target = event.target.closest('.layout-line');
    if (!target || dragging < 0) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    list.querySelector('[data-drop]')?.removeAttribute('data-drop');
    target.dataset.drop = Number(target.dataset.index) < dragging ? 'before' : 'after';
  });
  list.addEventListener('drop', event => {
    if (dragging < 0) return;
    event.preventDefault();
    const from = dragging;
    stopDrag();
    move(from, Number(event.target.closest('.layout-line')?.dataset.index ?? from));
  });
  function section({ id, hidden, widths }, index) {
    const item = items[id];
    const up = button('↑', () => move(index, index - 1));
    const down = button('↓', () => move(index, index + 1));
    up.setAttribute('aria-label', t('Move up') + ' · ' + t(item.title));
    down.setAttribute('aria-label', t('Move down') + ' · ' + t(item.title));
    up.disabled = index === 0;
    down.disabled = index === items.length - 1;
    const toggle = button(hidden ? 'Show' : 'Hide', () => {
      update(
        ({ sections }) => {
          sections[index].hidden = !hidden;
        },
        '[data-toggle-row="' + index + '"]'
      );
    });
    toggle.dataset.toggleRow = index;
    toggle.disabled = !hidden && state.sections.filter(entry => !entry.hidden).length === 1;
    toggle.setAttribute('aria-pressed', String(!hidden));
    const preview = button('Preview', () => {
      if (hidden) toggle.click();
      item.node.scrollIntoView({ block: 'center' });
    });
    const line = el(
      'div',
      'layout-line',
      el(
        'div',
        'tool-item',
        handle(index, item.title),
        el('strong', '', t(item.title)),
        row(up, down, toggle, preview)
      )
    );
    line.dataset.index = index;
    if (widths.length < 2) return line;
    const details = el(
      'details',
      'layout-widths',
      el('summary', '', t('Card widths') + ' · ' + widths.length)
    );
    details.open = expanded.has(id);
    details.addEventListener('toggle', () => {
      if (details.isConnected) {
        if (details.open) expanded.add(id);
        else expanded.delete(id);
      }
    });
    const fields = item.columns.map((column, i) => {
      const name = 'width-' + id + '-' + i;
      const label = field(cardLabel(column, i), name, widths[i], [
        [original, 'Original'],
        ...sizes,
        ['hide', 'Hide']
      ]);
      label.addEventListener('change', event => {
        expanded.add(id);
        try {
          update(
            ({ sections }) => {
              sections[index].widths[i] = event.target.value;
            },
            '[name="' + name + '"]'
          );
        } catch (issue) {
          event.target.value = widths[i];
          notice(details, issue.message, true);
        }
      });
      return label;
    });
    details.append(grid(...fields));
    line.append(details);
    return line;
  }
  const position = field('Placement', 'placement', state.placement, [
    ['bottom', 'Below sections'],
    ['top', 'Above sections']
  ]);
  position.addEventListener('change', event =>
    update(next => {
      next.placement = event.target.value;
    })
  );
  function draw() {
    list.replaceChildren(...state.sections.map(section));
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    position.querySelector('select').value = state.placement;
    extraList.replaceChildren(
      ...Array.from(extras, ([id, title]) => {
        const saved = state.widgets.find(item => item.id === id);
        const name = 'widget-' + id;
        const label = field(title, name, saved?.width || 'off', [['off', 'Off'], ...sizes]);
        label.addEventListener('change', event => {
          const width = event.target.value;
          update(
            next => {
              const index = next.widgets.findIndex(item => item.id === id);
              if (width === 'off') next.widgets.splice(index, 1);
              else if (index >= 0) next.widgets[index].width = width;
              else next.widgets.push({ id, width });
            },
            '[name="' + name + '"]'
          );
        });
        return label;
      })
    );
  }
  draw();
  const data = () => ({ template: adapter.slug, ...state });
  const file = el('input');
  file.type = 'file';
  file.accept = '.json';
  file.addEventListener('change', async () => {
    try {
      if (!file.files[0] || file.files[0].size > 32000) throw new Error();
      const saved = JSON.parse(await file.files[0].text());
      if (saved.template !== adapter.slug) throw new Error();
      apply(saved);
      notice(list, 'Saved in this browser.');
    } catch {
      notice(list, error, true);
    }
    file.value = '';
  });
  const title = field('Layout name', 'layoutName', '', 'text', { maxLength: 60 });
  const input = title.querySelector('input');
  const shelf = el('div', 'tool-actions');
  const snapshots = () => {
    const entries = read('layout-library', []);
    return Array.isArray(entries) ? entries.filter(entry => typeof entry?.name === 'string') : [];
  };
  function save() {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      throw new Error(t('Enter a layout name.'));
    }
    const saved = snapshots();
    if (saved.some(entry => entry.name === name))
      throw new Error(t('Choose a different layout name.'));
    write('layout-library', [...saved, { name, ...data() }]);
    input.value = '';
    library(name);
  }
  function library(name) {
    const entries = snapshots();
    shelf.hidden = !entries.length;
    if (!entries.length) return shelf.replaceChildren();
    const picker = field('Saved layouts', 'savedLayout', '', []);
    const menu = picker.querySelector('select');
    entries.forEach(entry => menu.add(new Option(entry.name, entry.name)));
    if (name) menu.value = name;
    const open = button('Restore layout', () => {
      apply(entries[menu.selectedIndex]);
      notice(shelf, 'Saved in this browser.');
    });
    const remove = button('Delete layout', () => {
      const key = menu.value;
      const modal = dialog(
        'Delete layout',
        el(
          'div',
          'tool-stack',
          el('strong', '', key),
          button(
            'Delete',
            () => {
              write(
                'layout-library',
                snapshots().filter(entry => entry.name !== key)
              );
              library();
              modal.close();
            },
            true
          )
        )
      );
    });
    shelf.replaceChildren(picker, open, remove);
  }
  library();
  actions.prepend(link('Theme', url('theme')), link('Page templates', url('templates')));
  content.append(
    card(
      'Dashboard sections',
      muted('Changes appear below and are saved in this browser.'),
      row(
        undo,
        redo,
        button('Reset', () => apply(defaults())),
        button('Import JSON', () => file.click()),
        button('Export JSON', () =>
          download(
            adapter.slug + '-layout.json',
            JSON.stringify(data(), null, 2),
            'application/json'
          )
        )
      ),
      list
    ),
    card('Optional widgets', position, extraList),
    card('Named layouts', row(title, button('Save layout', save, true)), shelf)
  );
}

export function render(ctx) {
  if (page === 'theme') return import('./theme.js').then(module => module.theme(ctx));
  if (page === 'customize') return customize(ctx);
  return import('./builder.js').then(module => module.templates(ctx));
}
