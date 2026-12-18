// Load before the first paint. Tools share the dashboard’s native settings.
(() => {
  'use strict';
  if (window.legacyPreferences) return;
  const root = document.documentElement;
  const prefix = 'gentelella-desk-';
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const languages = ['en', 'es', 'ar'];
  const modes = ['light', 'dark', 'system'];
  let mode;
  let lang;
  let theme;

  function read(name, session = false) {
    try {
      return (session ? sessionStorage : localStorage).getItem(prefix + name);
    } catch {
      return null;
    }
  }

  function write(name, value, session = false) {
    try {
      const storage = session ? sessionStorage : localStorage;
      if (value === null) storage.removeItem(prefix + name);
      else storage.setItem(prefix + name, value);
      return true;
    } catch {
      return false;
    }
  }

  function language() {
    const preview = new URLSearchParams(location.search).get('lang');
    if (languages.includes(preview)) {
      write('preview-language', preview, true);
      return preview;
    }
    const current = read('preview-language', true);
    if (languages.includes(current)) return current;
    const saved = read('language');
    return languages.includes(saved) ? saved : 'en';
  }

  function sync() {
    lang = language();
    const preview = new URLSearchParams(location.search).get('mode');
    const saved = modes.includes(preview) ? preview : read('theme');
    mode = modes.includes(saved) ? saved : 'system';
    apply();
  }

  // The theme editor can preview an appearance without writing a preference.
  let preview;
  function apply() {
    const currentMode = preview?.mode || mode;
    const currentLang = preview?.lang || lang;
    theme = currentMode === 'system' ? (scheme.matches ? 'dark' : 'light') : currentMode;
    root.lang = currentLang;
    root.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    root.dataset.legacyTheme = theme;
    root.dataset.legacyMode = currentMode;

    let appearance;
    try {
      appearance = preview || JSON.parse(read('appearance-v1'));
    } catch {
      // Ignore malformed or outdated preferences.
    }
    const accent = appearance?.accent;
    for (const [key, choices] of [
      ['density',['compact','roomy']], ['type',['system','serif']], ['nav',['compact','roomy','text']],
    ]) {
      const attr = 'data-desk-' + key;
      if (choices.includes(appearance?.[key])) root.setAttribute(attr, appearance[key]);
      else root.removeAttribute(attr);
    }
    root.style.setProperty('--legacy-brand', /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#0C786B');
    window.dispatchEvent(new CustomEvent('legacychange', { detail: { lang:currentLang, mode:currentMode, theme, preview:Boolean(preview) } }));
  }

  window.legacyPreferences = Object.freeze({
    previewAppearance(value) {
      if (value && (!modes.includes(value.mode) || !languages.includes(value.lang))) return;
      preview = value;
      apply();
    },
    get mode() { return preview?.mode || mode; },
    get theme() { return theme; },
    get lang() { return preview?.lang || lang; },
    setMode(value) {
      preview = null;
      if (!modes.includes(value)) return false;
      const url = new URL(location.href);
      if (url.searchParams.has('mode')) {
        url.searchParams.delete('mode');
        try {
          history.replaceState(history.state, '', url.href);
        } catch {
          // Local file previews may block history updates.
        }
      }
      const saved = write('theme', value === 'system' ? null : value);
      if (mode !== value) {
        mode = value;
        apply();
      }
      return saved;
    },
    setLanguage(value) {
      preview = null;
      if (!languages.includes(value)) return false;
      const saved = write('language', value);
      write('preview-language', null, true);
      const url = new URL(location.href);
      if (saved) url.searchParams.delete('lang');
      else url.searchParams.set('lang', value);
      if (url.href !== location.href) {
        try {
          history.replaceState(history.state, '', url.href);
        } catch {
          // Local file previews may block history updates.
        }
      }
      if (lang !== value) {
        lang = value;
        apply();
      }
      return saved;
    },
  });
  sync();
  scheme.addEventListener('change', () => { if (mode === 'system') apply(); });
  window.addEventListener('storage', event => {
    if (!event.key || ['theme', 'appearance-v1', 'language', 'preview-language'].some(name => event.key === prefix + name)) sync();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
})();
