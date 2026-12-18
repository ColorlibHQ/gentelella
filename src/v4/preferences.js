const preferences = window.legacyPreferences;
const modeKey = 'gentelella-desk-theme';
const languageKey = 'gentelella-desk-language';
const appearanceKey = 'gentelella-desk-appearance-v1';
const system = window.matchMedia('(prefers-color-scheme: dark)');

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function apply(mode) {
  const dark = mode === 'dark' || (mode === 'system' && system.matches);
  const root = document.documentElement;
  if (!preferences) {
    root.dataset.theme = dark ? 'dark' : 'light';
  }
  document.querySelector('.theme-toggle')?.setAttribute('aria-pressed', String(dark));
  document.querySelectorAll('input[name="theme"]').forEach(radio => {
    radio.checked = radio.value === mode;
  });
}

function sync() {
  // The token generator owns its session-only preview once initialized.
  if (document.getElementById('theme-overrides')) {
    return;
  }
  const saved = preferences?.mode ?? read(modeKey) ?? read('theme');
  apply(saved === 'dark' || saved === 'light' ? saved : 'system');
  const root = document.documentElement;
  let accent;
  try {
    accent = JSON.parse(read(appearanceKey))?.accent;
  } catch {
    /* Invalid preferences leave the native palette unchanged. */
  }
  if (/^#[0-9a-f]{6}$/i.test(accent)) {
    root.style.setProperty('--primary', accent);
    root.style.setProperty('--primary-dk', 'color-mix(in srgb, var(--primary), black 20%)');
    root.style.setProperty('--primary-lt', 'color-mix(in srgb, var(--primary) 12%, transparent)');
  } else {
    ['--primary', '--primary-lt', '--primary-dk'].forEach(name => root.style.removeProperty(name));
  }
  const lang = preferences?.lang ?? read(languageKey);
  const select = document.getElementById('dashboard-language');
  if (select) {
    select.value = ['es', 'ar'].includes(lang) ? lang : 'en';
  }
}

export function changeTheme(mode) {
  if (preferences) {
    return preferences.setMode(mode);
  }
  try {
    localStorage.setItem(modeKey, mode);
  } catch {
    /* Apply the selection to this page only. */
  }
  apply(mode);
}

export function toggleTheme() {
  changeTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}

export function bindPreferences() {
  sync();
  document.querySelector('.theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('dashboard-language')?.addEventListener('change', event => {
    if (preferences) {
      return preferences.setLanguage(event.target.value);
    }
    try {
      localStorage.setItem(languageKey, event.target.value);
      sessionStorage.removeItem('gentelella-desk-preview-language');
    } catch {
      /* Local storage may be blocked. */
    }
  });
  window.addEventListener('legacychange', sync);
  system.addEventListener('change', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', event => {
    if (!event.key || [modeKey, languageKey, appearanceKey].includes(event.key)) {
      sync();
    }
  });
}
