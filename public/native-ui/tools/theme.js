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
  form,
  link,
  url,
  download,
  dialog,
  read,
  write
} from './core.js';

const defaults = {
  accent: adapter.color.toLowerCase(),
  mode: 'system',
  lang: 'en',
  density: 'original',
  type: 'original',
  nav: 'original'
};
const spacing = [
  ['original', 'Original'],
  ['compact', 'Compact'],
  ['roomy', 'Spacious']
];
const navigation = adapter.slug === 'notika' ? [...spacing, ['text', 'Labels only']] : spacing;
const choices = {
  mode: [
    ['system', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark']
  ],
  lang: [
    ['en', 'English'],
    ['es', 'Español'],
    ['ar', 'العربية']
  ],
  density: spacing,
  type: [
    ['original', 'Original'],
    ['system', 'System sans serif'],
    ['serif', 'Serif']
  ],
  nav: navigation
};

function validate(raw) {
  const valid =
    raw &&
    typeof raw.accent === 'string' &&
    /^#[0-9a-f]{6}$/i.test(raw.accent) &&
    Object.hasOwn(raw, 'mode') &&
    Object.hasOwn(raw, 'lang');
  if (!valid) throw new Error(t('Choose a valid theme file.'));
  const result = { accent: raw.accent.toLowerCase() };
  for (const [key, values] of Object.entries(choices)) {
    const value = raw[key] === undefined ? defaults[key] : raw[key];
    if (!values.some(([id]) => id === value)) throw new Error(t('Choose a valid theme file.'));
    result[key] = value;
  }
  return result;
}

function variables({ accent, density, type, nav }) {
  const rgb = accent
    .slice(1)
    .match(/../g)
    .map(pair => parseInt(pair, 16));
  const [r, g, b] = rgb
    .map(n => n / 255)
    .map(n => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  const ink = r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000' : '#fff';
  const native = {
    cooladmin: { '--m-accent': accent, '--m-accent-rgb': rgb.join(', ') },
    sufee: { '--sufee-accent': accent },
    metis: { '--metis-accent': accent },
    concept: { '--desk-accent': accent, '--desk-ink': ink },
    elaadmin: { '--desk-accent': accent, '--desk-ink': ink },
    gentelella: {
      '--primary': accent,
      '--primary-dk': 'color-mix(in srgb, var(--primary), black 20%)',
      '--primary-lt': 'color-mix(in srgb, var(--primary) 12%, transparent)'
    }
  };
  const tokens = {
    '--legacy-brand': accent,
    ...(native[adapter.slug] || { '--native-accent': accent, '--native-ink': ink })
  };
  if (density !== 'original') {
    tokens['--desk-pad'] = density === 'roomy' ? '1.5rem' : '.7rem';
    tokens['--desk-row'] = density === 'roomy' ? '.95rem' : '.35rem';
  }
  if (type !== 'original')
    tokens['--desk-font'] =
      type === 'serif' ? 'Georgia, "Times New Roman", serif' : 'system-ui, sans-serif';
  if (['compact', 'roomy'].includes(nav))
    tokens['--desk-nav-pad'] = nav === 'roomy' ? '.85rem' : '.4rem';
  const declarations = Object.entries(tokens).map(
    ([name, value]) => '  ' + name + ': ' + value + ' !important;'
  );
  const selector = adapter.slug === 'cooladmin' ? ':root, body.app' : ':root';
  return selector + ' {\n' + declarations.join('\n') + '\n}';
}

export function theme({ content, actions }) {
  const key = adapter.slug + '-desk-appearance-v1';
  const prefs = window.legacyPreferences;
  const root = document.documentElement;
  const saved = () => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  };
  function current() {
    const accent = getComputedStyle(root).getPropertyValue('--legacy-brand').trim();
    const settings = { accent, mode: prefs.mode, lang: prefs.lang };
    try {
      return validate({ ...saved(), ...settings });
    } catch {
      return validate(settings);
    }
  }
  const initial = current();
  let active = initial;
  const history = [];
  try {
    const last = read('previous-theme', null);
    if (last) history.push(validate(last));
  } catch {
    /* Older settings can be ignored. */
  }
  const override = el('style');
  const attribute = ['concept', 'elaadmin'].includes(adapter.slug)
    ? 'data-accent'
    : ['notika', 'srtdash', 'kiaalap'].includes(adapter.slug)
      ? 'data-native-accent'
      : '';
  const previous = attribute && root.getAttribute(attribute);
  const color = el('code', '', initial.accent);
  const status = el('span', 'tool-muted');
  status.setAttribute('role', 'status');
  const undo = button('Undo', () => preview(history.pop(), false));
  const discard = button('Discard', () => {
    history.length = 0;
    preview(initial, false);
  });
  const labels = {
    mode: 'Theme',
    lang: 'Language',
    density: 'Density',
    type: 'Typeface',
    nav: adapter.slug === 'notika' ? 'Horizontal navigation' : 'Desktop navigation'
  };
  const fields = grid(
    field('Accent color', 'accent', initial.accent, 'color'),
    ...Object.keys(choices).map(key => field(labels[key], key, initial[key], choices[key]))
  );
  const editor = form([fields], 'Apply', raw => {
    const data = validate(raw);
    if (changed(data)) write('previous-theme', initial);
    localStorage.setItem(
      key,
      JSON.stringify({
        ...saved(),
        accent: data.accent,
        density: data.density,
        type: data.type,
        nav: data.nav
      })
    );
    prefs.setMode(data.mode);
    prefs.setLanguage(data.lang);
    location.reload();
  });
  const sample = el('div', 'theme-sample', el('span'), color, status);
  function changed(data) {
    return Object.keys(defaults).some(key => initial[key] !== data[key]);
  }
  function preview(data, remember = true) {
    const draft = validate(data);
    if (remember && Object.keys(defaults).some(key => active[key] !== draft[key])) {
      history.push(active);
      if (history.length > 40) history.shift();
    }
    active = draft;
    for (const [key, value] of Object.entries(active)) editor.elements.namedItem(key).value = value;
    const dirty = changed(active);
    // Let existing chart, direction and mode listeners redraw the native page.
    // The temporary stylesheet overrides only the current template's accent.
    override.textContent = dirty ? variables(active) : '';
    prefs.previewAppearance(dirty ? active : null);
    if (attribute) {
      if (dirty || previous) root.setAttribute(attribute, dirty ? active.accent : previous);
      else root.removeAttribute(attribute);
    }
    undo.disabled = !history.length;
    discard.disabled = !dirty;
    status.textContent = t(dirty ? 'Previewing changes' : 'Current appearance');
    color.textContent = active.accent;
    window.dispatchEvent(new Event('resize'));
  }
  undo.disabled = !history.length;
  discard.disabled = true;
  status.textContent = t('Current appearance');
  fields.addEventListener('change', () => preview(Object.fromEntries(new FormData(editor))));
  const picker = fields.querySelector('[name=accent]');
  picker.addEventListener('input', () => {
    color.textContent = picker.value;
    override.textContent = variables(validate({ ...active, accent: picker.value }));
    discard.disabled = false;
  });
  const file = el('input');
  file.type = 'file';
  file.accept = '.json';
  file.addEventListener('change', async () => {
    try {
      if (!file.files[0] || file.files[0].size > 16000) throw new Error();
      preview(JSON.parse(await file.files[0].text()));
      notice(editor, 'Theme loaded. Apply to keep these changes.');
    } catch {
      notice(editor, 'Choose a valid theme file.', true);
    }
    file.value = '';
  });
  async function copy() {
    const css = variables(validate(Object.fromEntries(new FormData(editor))));
    try {
      await navigator.clipboard.writeText(css);
      notice(editor, 'CSS variables copied.');
    } catch {
      const area = field('CSS variables', 'variables', css, 'textarea', {
        readOnly: true,
        rows: 10
      });
      dialog('Copy CSS variables', area);
      const text = area.querySelector('textarea');
      text.dir = 'ltr';
      text.focus();
      text.select();
    }
  }
  const apply = editor.querySelector('[type=submit]');
  editor.append(
    sample,
    row(
      apply,
      undo,
      discard,
      button('Reset', () => preview(defaults))
    )
  );
  actions.prepend(link('Dashboard builder', url('customize')));
  content.append(
    card(
      'Appearance',
      override,
      muted('Preview the dashboard below. Apply to save your changes.'),
      editor,
      row(
        button('Import JSON', () => file.click()),
        button('Export JSON', () => {
          const current = validate(Object.fromEntries(new FormData(editor)));
          download(
            adapter.slug + '-theme.json',
            JSON.stringify(current, null, 2),
            'application/json'
          );
        }),
        button('Copy CSS variables', copy)
      )
    )
  );
}
