import { adapter, el, button, row, muted, dialog, notice, download } from './core.js';

export const maxBlocks = 24;
const maxBytes = 256 * 1024;

function parse(raw, library) {
  const keys = ['version', 'title', 'autoTitle', 'blocks'];
  if (
    raw?.version !== 1 ||
    Object.keys(raw).some(key => !keys.includes(key)) ||
    typeof raw.title !== 'string' ||
    raw.title.length > 100 ||
    (Object.hasOwn(raw, 'autoTitle') && typeof raw.autoTitle !== 'boolean') ||
    !Array.isArray(raw.blocks) ||
    !raw.blocks.length ||
    raw.blocks.length > maxBlocks
  )
    return null;
  const blocks = raw.blocks.map(library.validate);
  if (blocks.includes(null)) return null;
  return { title: raw.title, autoTitle: raw.autoTitle === true, blocks };
}

export function projectTools(library, getPage, commit, params) {
  const input = el('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  const panel = el(
    'div',
    'tool-stack',
    row(
      button('Export project', () => {
        const json = JSON.stringify({ version: 1, ...getPage() }, null, 2);
        download(adapter.slug + '-project.json', json, 'application/json');
      }),
      button('Import project', () => input.click()),
      input
    )
  );
  const invalid = () =>
    notice(
      panel,
      'Invalid project. Check the file, component settings and 24-component limit.',
      true
    );
  function review(data) {
    const next = parse(data, library);
    if (!next) return invalid();
    notice(panel, '');
    const list = el(
      'ol',
      'pb-review',
      ...next.blocks.map(block =>
        el(
          'li',
          '',
          block.heading?.trim() || library.name(block.kind),
          block.source === 'http' ? ' · HTTP' : ''
        )
      )
    );
    const modal = dialog(
      'Review project',
      el(
        'div',
        'tool-stack',
        el('strong', '', next.title),
        list,
        muted('This replaces the current page. You can undo the import.'),
        next.blocks.some(block => block.source === 'http')
          ? muted('HTTP components will request records from this site.')
          : null,
        row(
          button(
            'Apply project',
            () => {
              commit(next);
              modal.close();
            },
            true
          ),
          button('Cancel', () => modal.close())
        )
      )
    );
  }
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > maxBytes) return invalid();
    try {
      review(JSON.parse(await file.text()));
    } catch {
      invalid();
    }
  });
  if (params.has('starter')) {
    const blocks = params
      .get('starter')
      .split(',', maxBlocks + 1)
      .map(kind => ({ kind }));
    review({ version: 1, title: params.get('title') ?? getPage().title, blocks });
    for (const key of ['starter', 'title', 'catalog', 'block', 'component', 'source'])
      params.delete(key);
    history.replaceState(history.state, '', '?' + params);
  }
  return panel;
}
