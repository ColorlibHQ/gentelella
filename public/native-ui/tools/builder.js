import { maxBlocks, projectTools } from './builder-project.js';
import {
  adapter,
  t,
  el,
  button,
  row,
  card,
  field,
  notice,
  muted,
  dialog,
  link,
  url,
  target,
  params,
  write,
  read,
  download
} from './core.js';
import { title as reportTitle } from './data/dashboard-report.js';
import { catalog } from './builder-blocks.js';
import { fragment, standalone } from './builder-export.js';

function copyAction(code) {
  return button('Copy HTML', async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      notice(code.parentElement.parentElement, 'HTML copied.');
    } catch {
      code.focus();
      code.select();
    }
  });
}

function configure(library, block, position, apply) {
  const panel = el('div', 'pb-configure');
  const editing = position >= 0;
  const search = field('Search components', 'find-component', '', 'search');
  const options = el('div', 'pb-options');
  const fields = el('form', 'tool-stack');
  const sample = el('div', 'pb-sample tool-stack');
  const snippet = field('HTML', 'component-html', '', 'textarea', { readOnly: true, rows: 5 });
  const code = snippet.querySelector('textarea');
  code.dir = 'ltr';
  const copy = copyAction(code);
  const source = el(
    'details',
    '',
    el('summary', '', t('Component HTML')),
    el(
      'div',
      'tool-stack',
      muted('Use this fragment with the original template styles.'),
      snippet,
      row(copy)
    )
  );
  const editor = el('div', 'tool-stack', fields, sample, source);
  function refresh() {
    if (!source.open) return;
    copy.disabled = !!sample.querySelector('[data-state=loading], [data-state=error]');
    code.value = copy.disabled
      ? t('Load or remove unavailable records before exporting.')
      : fragment(sample);
  }
  source.addEventListener('toggle', refresh);
  sample.addEventListener('resourcechange', refresh);
  const title = editing ? 'Edit component' : 'Component library';
  if (!editing) panel.append(el('div', 'tool-stack', search, options));
  panel.append(editor);
  const modal = dialog(title, panel, 'pb-dialog');
  if (editing) panel.classList.add('pb-edit');
  function select(next) {
    block = next;
    fields.replaceChildren(
      el('strong', '', library.name(block.kind)),
      ...library.controls(block),
      button(editing ? 'Save changes' : 'Insert into page', null, true)
    );
    sample.replaceChildren(library.render(block));
    refresh();
    options.querySelectorAll('button').forEach(node => {
      node.setAttribute('aria-pressed', String(node.dataset.kind === block.kind));
    });
  }
  function list() {
    const query = search.querySelector('input').value.trim().toLowerCase();
    const matches = library.kinds.filter(([kind, label]) =>
      (kind + ' ' + label).toLowerCase().includes(query)
    );
    options.replaceChildren(
      ...matches.map(([kind, label]) => {
        const option = button(label, () => {
          select({ kind });
          if (matchMedia('(max-width: 700px)').matches) fields.scrollIntoView({ block: 'nearest' });
        });
        option.dataset.kind = kind;
        option.setAttribute('aria-pressed', String(block.kind === kind));
        return option;
      })
    );
    if (!matches.length) options.append(muted('No results'));
    else if (!matches.some(([kind]) => kind === block.kind)) select({ kind: matches[0][0] });
    editor.hidden = !matches.length;
  }
  const value = () => ({ kind: block.kind, ...Object.fromEntries(new FormData(fields)) });
  fields.addEventListener('input', event => {
    // Typing in the heading must not repeat requests to the adapter.
    if (event.target.name === 'width') {
      sample.firstElementChild.dataset.width = event.target.value;
    } else if (event.target.name === 'heading' && sample.querySelector('[data-resource]')) {
      sample.querySelector('.tool-section').textContent =
        event.target.value.trim() || library.name(block.kind);
    } else sample.replaceChildren(library.render(library.normalize(value())));
    refresh();
  });
  fields.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const next = library.validate(value());
      if (!next)
        throw new Error(
          t('Check the values and enter up to 30 nonempty lines in the indicated format.')
        );
      apply(next, position);
      modal.close();
    } catch (error) {
      notice(fields, error.message, true);
    }
  });
  search.addEventListener('input', list);
  if (!editing) list();
  select(block);
  const active = options.querySelector('[aria-pressed=true]');
  if (active)
    options.scrollTop = active.offsetTop - (options.clientHeight - active.offsetHeight) / 2;
  (editing ? fields : search).querySelector('input')?.focus({ preventScroll: true });
}

export function templates({ content, actions }) {
  const library = catalog();
  const saved = read('page', {});
  const blocks = Array.isArray(saved.blocks)
    ? saved.blocks.slice(0, maxBlocks).map(library.normalize).filter(Boolean)
    : [];
  const autoTitle = saved.autoTitle === true || typeof saved.title !== 'string';
  let state = {
    autoTitle,
    title: autoTitle ? reportTitle() : saved.title.slice(0, 100),
    blocks: blocks.length ? blocks : [{ kind: 'metrics' }, { kind: 'records' }]
  };
  const undo = [];
  const redo = [];
  const rendered = new WeakMap();
  const title = field('Page title', 'title', state.title, 'text', { maxLength: 100 });
  const titleInput = title.querySelector('input');
  const kinds = field('Component', 'kind', 'form', library.kinds);
  const stack = el('div', 'tool-stack pb-stack');
  stack.tabIndex = 0;
  stack.setAttribute('role', 'region');
  stack.setAttribute('aria-label', t('Components'));
  const preview = el('div', 'tool-stack pb-page');
  const layout = el('div', 'tool-stack pb-canvas');
  const count = el('span', 'tool-muted');
  const heading = el('h2', adapter.title);
  const codeField = field('HTML', 'html', '', 'textarea', { readOnly: true, rows: 6 });
  const code = codeField.querySelector('textarea');
  code.dir = 'ltr';

  function store(next) {
    try {
      write('page', next);
    } catch (error) {
      notice(content, error.message, true);
    }
    state = next;
  }
  function commit(next, merge = false) {
    if (!merge) {
      undo.push(state);
      if (undo.length > 40) undo.shift();
    }
    redo.length = 0;
    const titleOnly = next.blocks === state.blocks;
    store(next);
    if (titleOnly) update();
    else draw();
  }
  function restore(from, to) {
    if (!from.length) return;
    to.push(state);
    store(from.pop());
    draw();
  }
  function insert(value, position = -1) {
    const next = [...state.blocks];
    if (position === -1) {
      if (next.length >= maxBlocks) throw new Error(t('Up to 24 components.'));
      next.push(library.normalize(value));
    } else next[position] = value;
    commit({ ...state, blocks: next });
    if (position === -1) stack.scrollTop = stack.scrollHeight;
  }
  const back = button('Undo', () => restore(undo, redo));
  const forward = button('Redo', () => restore(redo, undo));
  const mobile = button('Mobile preview', () => {
    mobile.setAttribute('aria-pressed', String(preview.classList.toggle('pb-mobile')));
  });
  const rtl = button('RTL preview', () => {
    preview.dir = preview.dir === 'rtl' ? 'ltr' : 'rtl';
    rtl.setAttribute('aria-pressed', String(preview.dir === 'rtl'));
    update();
  });
  preview.dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  mobile.setAttribute('aria-pressed', 'false');
  rtl.setAttribute('aria-pressed', String(preview.dir === 'rtl'));
  const add = button('Add component', () => insert({ kind: kinds.querySelector('select').value }));
  const browse = button(
    'Component library',
    () => configure(library, { kind: kinds.querySelector('select').value }, -1, insert),
    true
  );

  const copy = copyAction(code);
  const snippet = button('Download HTML', () =>
    download(adapter.slug + '-page.html', code.value, 'text/html')
  );
  const file = button(
    'Download standalone HTML',
    () => {
      const html = standalone(preview, state.title || adapter.name);
      download(adapter.slug + '-standalone.html', html, 'text/html');
    },
    true
  );
  function update() {
    heading.textContent = state.title.trim();
    back.disabled = !undo.length;
    forward.disabled = !redo.length;
    add.disabled = state.blocks.length >= maxBlocks;
    count.textContent = t('{count} of 24 components', { count: state.blocks.length });
    const pending = !!preview.querySelector('[data-state=loading], [data-state=error]');
    for (const control of [copy, snippet, file]) control.disabled = pending;
    code.value = pending
      ? t('Load or remove unavailable records before exporting.')
      : fragment(preview);
  }
  function draw() {
    titleInput.value = state.title;
    stack.replaceChildren(
      ...state.blocks.map((block, index) => {
        const move = offset => {
          const next = [...state.blocks];
          const to = index + offset;
          [next[index], next[to]] = [next[to], next[index]];
          commit({ ...state, blocks: next });
          stack.children[to].querySelector('button:not(:disabled)')?.focus();
        };
        const up = button('↑', () => move(-1));
        const down = button('↓', () => move(1));
        up.setAttribute('aria-label', t('Move up'));
        down.setAttribute('aria-label', t('Move down'));
        up.disabled = index === 0;
        down.disabled = index === state.blocks.length - 1;
        const edit = button('Edit', () => configure(library, block, index, insert));
        const duplicate = button('Duplicate', () => {
          const next = [...state.blocks];
          next.splice(index + 1, 0, { ...block });
          commit({ ...state, blocks: next });
          stack.children[index + 1].querySelector('button:not(:disabled)')?.focus();
        });
        duplicate.disabled = state.blocks.length >= maxBlocks;
        const remove = button('Remove', () => {
          commit({ ...state, blocks: state.blocks.filter((_, i) => i !== index) });
        });
        remove.disabled = state.blocks.length < 2;
        const label = block.heading?.trim() || library.name(block.kind);
        return el(
          'div',
          'tool-item',
          el('strong', '', label),
          row(up, down, edit, duplicate, remove)
        );
      })
    );
    preview.replaceChildren(heading, layout);
    layout.replaceChildren(
      ...state.blocks.map(block => {
        if (block.kind === 'countdown') return library.render(block);
        if (!rendered.has(block)) rendered.set(block, library.render(block));
        return rendered.get(block);
      })
    );
    update();
  }
  let typing = false;
  titleInput.addEventListener('input', () => {
    commit({ ...state, title: titleInput.value, autoTitle: false }, typing);
    typing = true;
  });
  titleInput.addEventListener('blur', () => {
    typing = false;
  });
  preview.addEventListener('resourcechange', update);
  actions.prepend(
    link('Dashboard builder', url('customize')),
    link('Components', target('components'))
  );
  content.append(
    el(
      'div',
      'tool-split pb-layout',
      card(
        'Components',
        title,
        projectTools(library, () => state, commit, params),
        row(back, forward, count),
        kinds,
        row(add, browse),
        stack
      ),
      card('Preview', row(mobile, rtl), preview, muted('Export includes the records shown here.'))
    ),
    card(
      'HTML',
      muted('Use this fragment with the original template styles.'),
      codeField,
      row(copy, snippet),
      muted('The standalone page keeps interactive widgets offline. Changes reset on reload.'),
      row(file)
    )
  );
  draw();
  const requested = library.normalize({
    kind: params.get('block') || params.get('component'),
    source: params.get('source')
  });
  if (requested || params.get('catalog') === '1') {
    configure(library, requested || { kind: 'metrics' }, -1, insert);
    for (const key of ['component', 'block', 'catalog', 'source']) params.delete(key);
    history.replaceState(history.state, '', '?' + params);
  }
}
