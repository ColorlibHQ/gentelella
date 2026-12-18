// Locale updates touch text and accessibility labels only. No replacement HTML.
(() => {
  'use strict';
  const settings = window.legacyPreferences;
  if (!settings || document.getElementById('legacy-prefs')) return;
  const labels = window.legacyLabels || {};
  const memory = new WeakMap();
  const skip = 'script,style,noscript,code,pre,kbd,samp,textarea,svg,canvas,template,[translate="no"],[contenteditable],[data-no-i18n]';
  const attrs = ['title', 'placeholder', 'aria-label', 'aria-description'];
  const names = { en: 'English', es: 'Español', ar: 'العربية' };
  const index = { en: 0, es: 1, ar: 2 };
  const ui = {
    heading: ['Display preferences', 'Preferencias de pantalla', 'تفضيلات العرض'],
    mode: ['Appearance', 'Apariencia', 'المظهر'],
    light: ['Light', 'Claro', 'فاتح'],
    dark: ['Dark', 'Oscuro', 'داكن'],
    system: ['System', 'Sistema', 'النظام'],
    lang: ['Language', 'Idioma', 'اللغة'],
    close: ['Close', 'Cerrar', 'إغلاق'],
    unsaved: ['Only applied to this page.', 'Solo se aplica a esta página.', 'يسري على هذه الصفحة فقط.'],
  };
  const text = id => ui[id][index[settings.lang]];
  // Match known counters without transforming names, order IDs or arbitrary numbers.
  function dynamicLabel(key) {
    const spanish = settings.lang === 'es';
    const match = key.match(/^(\d+) (min|minutes?|hours?|days?) ago$/);
    if (match) {
      const [, n, unit] = match;
      const units = unit.startsWith('h') ? ['h', 'ساعة'] : unit.startsWith('d') ? ['d', 'يوم'] : ['min', 'دقيقة'];
      return spanish ? 'Hace ' + n + ' ' + units[0] : 'قبل ' + n + ' ' + units[1];
    }
    const order = key.match(/^edit order (\d+)$/);
    if (order) return (spanish ? 'Editar pedido ' : 'تعديل الطلب ') + order[1];
    const rows = key.match(/^(\d+) of (\d+)$/);
    if (rows) return rows[1] + (spanish ? ' de ' : ' من ') + rows[2];
    const unread = key.match(/^(?:(notifications|messages), )?(\d+) unread$/);
    if (unread) {
      const noun = unread[1] === 'messages' ? ['Mensajes', 'الرسائل'] : ['Avisos', 'الإشعارات'];
      const prefix = unread[1] ? (spanish ? noun[0] + ', ' : noun[1] + '، ') : '';
      return prefix + unread[2] + (spanish ? ' sin leer' : ' غير مقروءة');
    }
    return '';
  }

  function translate(source) {
    if (settings.lang === 'en' || !source || source.length > 360) return source;
    const match = source.match(/^([\s…:.*!›→←]*)(.*?)([\s…:.*!›→←]*)$/s);
    const key = match[2].replace(/\s+/g, ' ').replace(/’/g, "'").toLowerCase();
    if (!key) return source;
    const translated = (Object.hasOwn(labels, key) && labels[key][index[settings.lang] - 1]) || dynamicLabel(key);
    if (!translated) return source;
    return match[1] + translated + match[3];
  }

  function update(node, field, current) {
    const saved = memory.get(node);
    const entry = saved?.[field];
    const source = entry?.output === current ? entry.source : current;
    const output = translate(source);
    if (current === output) return;
    if (!saved) memory.set(node, {});
    memory.get(node)[field] = { source, output };
    if (field === 'data') {
      const parent = node.parentElement;
      // Preserve the implicit option value even if the display label changes.
      if (parent.matches('option:not([value])')) parent.setAttribute('value', parent.value);
      node.data = output;
    } else {
      node.setAttribute(field, output);
    }
  }

  function localize(node) {
    const el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || el.nodeType !== 1 || el.closest(skip)) return;
    if (node.nodeType === 3) {
      if (node.data.trim()) update(node, 'data', node.data);
      return;
    }
    for (const attr of attrs) {
      if (node.hasAttribute(attr) && !(attr === 'aria-label' && node.hasAttribute('data-keep-label'))) {
        update(node, attr, node.getAttribute(attr));
      }
    }
    for (const child of node.childNodes) localize(child);
  }

  const originalTitle = document.title;
  let activeLanguage = 'en';
  const observer = new MutationObserver(records => {
    const changes = new Set();
    for (const record of records) {
      if (record.type === 'childList') {
        for (const node of record.addedNodes) changes.add(node);
      } else changes.add(record.target);
    }
    for (const node of changes) if (node.isConnected) localize(node);
  });

  function applyLanguage() {
    if (activeLanguage === settings.lang) return;
    activeLanguage = settings.lang;
    observer.disconnect();
    localize(document.body);
    document.title = originalTitle.split(/(\s+[|·–—-]\s+)/).map(translate).join('');
    if (activeLanguage !== 'en') {
      observer.observe(document.body, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attrs,
      });
    }
  }

  const paths = {
    display: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
    close: 'M6 6l12 12M6 18L18 6',
    light: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    dark: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
    system: 'M3 4h18v13H3zM12 17v3m-4 0h8',
  };

  function add(tag, host, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    host.append(element);
    return element;
  }
  function icon(parent, name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    parent.append(svg);
  }

  const trigger = add('button', document.body, 'legacy-trigger');
  trigger.translate = false;
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'legacy-prefs');
  icon(trigger, 'display');
  const panel = add('section', document.body);
  panel.id = 'legacy-prefs';
  panel.translate = false;
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'legacy-prefs-name');
  const title = add('div', panel, 'lp-head');
  const heading = add('span', title);
  heading.id = 'legacy-prefs-name';
  const close = add('button', title);
  close.type = 'button';
  icon(close, 'close');
  const controls = [];
  const legends = {};
  for (const [type, values] of [['mode', ['light', 'dark', 'system']], ['lang', Object.keys(names)]]) {
    const group = add('fieldset', panel);
    legends[type] = add('legend', group);
    const choices = add('div', group, 'lp-options');
    for (const value of values) {
      const label = add('label', choices);
      const input = add('input', label);
      input.name = `legacy-${type}`;
      input.type = 'radio';
      input.value = value;
      if (type === 'mode') icon(label, value);
      const caption = add('span', label);
      if (type === 'lang') {
        caption.lang = value;
        caption.dir = 'auto';
        caption.textContent = names[value];
      }
      controls.push({ type, value, input, caption });
      input.addEventListener('change', () => {
        if (!input.checked) return;
        const saved = type === 'mode' ? settings.setMode(value) : settings.setLanguage(value);
        status.textContent = saved ? '' : text('unsaved');
      });
    }
  }
  const status = add('div', panel);
  status.setAttribute('role', 'status');

  function render() {
    heading.textContent = text('heading');
    trigger.title = text('heading');
    trigger.setAttribute('aria-label', text('heading'));
    close.setAttribute('aria-label', text('close'));
    for (const [id, legend] of Object.entries(legends)) legend.textContent = text(id);
    for (const { type, value, input, caption } of controls) {
      if (type === 'mode') caption.textContent = text(value);
      input.checked = value === settings[type];
    }
    applyLanguage();
  }

  function toggle(open, restore = true) {
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('input:checked')?.focus({ preventScroll: true });
    else if (restore) trigger.focus({ preventScroll: true });
  }
  trigger.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      toggle(false);
    }
  });
  function dismiss(event) {
    if (!panel.hidden && !panel.contains(event.target) && !trigger.contains(event.target)) toggle(false, false);
  }
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('focusin', dismiss);
  window.addEventListener('legacychange', render);
  render();

  // Match page demos by filename. Preserve each control's original label even
  // if the locale changes before the page-specific script has loaded.
  const page = location.pathname.split('/').pop().replace(/\.html$/, '');
  const pages = "chat faq file_manager form form_buttons form_upload form_wizards general_elements level2 lock_screen login map media_gallery page_404 page_500 playground pricing_tables register theme verify_2fa";
  if (pages.split(' ').includes(page)) {
    let domReady = false;
    document.addEventListener('DOMContentLoaded', () => { domReady = true; }, { once: true });
    const source = document.currentScript.src;
    const original = node => {
      const cursor = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const parts = [];
      while (cursor.nextNode()) {
        const part = cursor.currentNode;
        const saved = memory.get(part)?.data;
        parts.push(saved?.output === part.data ? saved.source : part.data);
      }
      return parts.join(' ').trim().replace(/\s+/g, ' ');
    };
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('examples.css', source).href;
    const script = document.createElement('script');
    script.src = new URL('examples.js', source).href;
    script.onload = () => {
      const start = () => {
        script.initialize({ page, original, root: new URL('../', source) });
        document.documentElement.dataset.examplesReady = 'true';
      };
      if (document.readyState === 'complete' || domReady) start();
      else document.addEventListener('DOMContentLoaded', start, { once: true });
    };
    document.head.append(stylesheet, script);
  }
})();

// Load the native dashboard tools only when a view or saved layout needs them.
(() => {
  const script = document.currentScript;
  const home = new URL('../production/index.html', script.src);
  if (![home.pathname, home.pathname.replace(/index[.]html$/, '')].includes(location.pathname)) return;
  let saved = false;
  try { saved = Boolean(localStorage.getItem('gentelella-tools-v1:dashboard')); } catch { /* Optional local preference. */ }
  if (!saved && !new URLSearchParams(location.search).has('tool')) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('tools/tools.css', script.src).href;
  document.head.append(css);
  const extensions = document.createElement('link');
  extensions.rel = 'stylesheet';
  extensions.href = new URL('tools/extensions.css', script.src).href;
  document.head.append(extensions);
  const moduleUrl = new URL('tools/main.js', script.src).href;
  const start = () => import(moduleUrl).then(tools => tools.start());
  document.addEventListener('DOMContentLoaded', start, { once: true });
})();

// Load search on demand and hydrate only the message and calendar hosts on this page.
(() => {
  const script = document.currentScript;
  const home = new URL('../production/index.html', script.src).href;
  const moduleUrl = name => new URL('tools/' + name, script.src).href;
  const hosts = '[data-flow-message],[data-flow-agenda],[data-flow-board]';
  let style;
  function styles() {
    if (style) return style;
    const href = moduleUrl('tools.css');
    if ([...document.styleSheets].some(sheet => sheet.href === href)) return Promise.resolve();
    style = new Promise(resolve => {
      const link = [...document.querySelectorAll('link[rel=stylesheet]')].find(item => item.href === href)
        || document.createElement('link');
      link.addEventListener('load', resolve, { once:true });
      link.addEventListener('error', resolve, { once:true });
      if (!link.isConnected) {
        link.rel = 'stylesheet';
        link.href = href;
        document.head.append(link);
      }
    });
    return style;
  }
  async function open(query = '') {
    const [finder] = await Promise.all([import(moduleUrl('finder.js')), styles()]);
    finder.openFinder(String(query));
  }
  window.dashboardFlows = Object.freeze({ home, open });
  const entry = new URL(location.href);
  if (entry.searchParams.get('finder') === '1') {
    entry.searchParams.delete('finder');
    history.replaceState(history.state,'',entry);
    window.addEventListener('load',() => open(),{ once:true });
  }
  window.addEventListener('keydown', event => {
    if (event.isComposing || event.repeat || event.defaultPrevented || event.altKey || event.shiftKey) return;
    const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    const slash = event.key === '/' && !event.ctrlKey && !event.metaKey &&
      !event.target.closest?.('input,textarea,select,[contenteditable],[role=textbox]');
    if (!shortcut && !slash) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!document.querySelector('dialog[open]')) open();
  }, true);
  const panel = document.getElementById('legacy-prefs');
  if (panel) {
    const search = document.createElement('button');
    search.type = 'button';
    search.className = 'lp-search';
    search.setAttribute('aria-keyshortcuts', 'Control+k Meta+k');
    const label = () => {
      search.textContent = ({ es:'Buscar registros y favoritos', ar:'البحث في السجلات والمفضلة' })[document.documentElement.lang] || 'Search records and pins';
    };
    search.addEventListener('click', () => {
      if (!panel.hidden) document.querySelector('.legacy-trigger')?.click();
      open();
    });
    label();
    window.addEventListener('legacychange', label);
    panel.append(search);
    const notifications = document.createElement('button');
    notifications.type = 'button';
    notifications.className = 'lp-notifications';
    const trigger = document.querySelector('.legacy-trigger');
    const badge = document.createElement('span');
    badge.className = 'lp-unread';
    badge.setAttribute('aria-hidden', 'true');
    trigger.append(badge);
    const activityKey = 'gentelella-desk-activity-v1';
    function caption() {
      const language = document.documentElement.lang;
      const title = ({ es:'Notificaciones de actividad', ar:'إشعارات النشاط' })[language] || 'Activity notifications';
      // Show a count only. Load the activity view and its stores on demand.
      let count = 0;
      try {
        const items = JSON.parse(localStorage.getItem(activityKey));
        if (Array.isArray(items)) count = items.slice(0,40).filter(item => item?.read === false).length;
      } catch { /* No badge if browser storage is unavailable. */ }
      const number = count.toLocaleString(language);
      badge.hidden = !count;
      badge.textContent = count ? number : '';
      notifications.textContent = count ? `${title} (${number})` : title;
      if (count) trigger.setAttribute('aria-description', notifications.textContent);
      else trigger.removeAttribute('aria-description');
    }
    window.addEventListener('dashboardactivity', caption);
    window.addEventListener('storage', event => {
      if (!event.key || event.key === activityKey) caption();
    });
    window.addEventListener('pageshow', caption);
    notifications.addEventListener('click', async () => {
      if (!panel.hidden) document.querySelector('.legacy-trigger')?.click();
      const [module] = await Promise.all([import(moduleUrl('notifications.js')), styles()]);
      module.openNotifications();
    });
    caption();
    window.addEventListener('legacychange', caption);
    panel.append(notifications);
  }

  let pending = false;
  function hydrate() {
    if (pending) return;
    pending = true;
    queueMicrotask(async () => {
      try {
        const [flows] = await Promise.all([import(moduleUrl('flows.js')), styles()]);
        flows.mount();
      } finally { pending = false; }
    });
  }
  if (document.querySelector(hosts)) hydrate();
  new MutationObserver(records => {
    for (const change of records) {
      if (change.type === 'attributes' || [...change.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches(hosts) || node.querySelector(hosts)))) {
        hydrate();
        break;
      }
    }
  }).observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:['data-flow-message'] });
})();
