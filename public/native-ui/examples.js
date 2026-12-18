// Load only on pages that contain these examples. Leave the template's menus,
// framework controls and existing page-specific handlers in charge.
document.currentScript.initialize = function (options) {
  'use strict';
  const { page, root, original } = options;
  const all = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const lang = (en, es, ar) => ({ es, ar }[document.documentElement.lang] || en);
  const local = path => new URL(path, root).href;
  const text = node => node?.textContent.trim().replace(/\s+/g, ' ') || '';
  const label = node => (original(node) || node.getAttribute('aria-label') || node.title || node.value || '').trim();
  const el = (tag, value, css) => {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (css) node.className = css;
    return node;
  };
  const button = (caption, run) => {
    const node = el('button', caption, 'native-action');
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  };
  const link = (caption, path) => {
    const node = el('a', caption, 'native-action');
    node.href = local(path);
    return node;
  };
  const click = (node, run) => {
    if (!node || node.matches('[disabled],.disabled,[aria-disabled="true"],[onclick],[data-bs-toggle],[data-bs-dismiss]')) return;
    node.addEventListener('click', event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      run(node);
    });
  };
  const context = '.card-body,.m-card,.dashboard-card-body,.panel-body,.widget,.panel,.card,.error-card,.login-form-body,.breadcomb-area,.pricing-list,section,main';
  let active;
  const close = (restore = true) => {
    if (!active) return;
    const { box, origin } = active;
    active = null;
    box.remove();
    if (restore && origin.isConnected) origin.focus();
  };
  const open = (origin, heading, anchor = origin.closest(context) || origin.parentElement) => {
    close(false);
    const box = el('section', '', 'native-example');
    box.setAttribute('translate', 'no');
    box.setAttribute('aria-label', heading);
    box.tabIndex = -1;
    const top = el('div', '', 'native-example-row');
    top.append(el('strong', heading), button(lang('Close', 'Cerrar', 'إغلاق'), () => close()));
    box.append(top);
    anchor.append(box);
    active = { box, origin };
    box.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    box.focus({ preventScroll: true });
    requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    return box;
  };
  window.addEventListener('legacychange', () => close(false));
  const field = (box, caption, value = '', type = 'text') => {
    const wrap = el('label', caption, 'native-field');
    const input = el('input');
    input.type = type;
    input.value = value;
    wrap.append(input);
    box.append(wrap);
    return input;
  };
  const status = (box, message) => {
    let output = box.querySelector('.native-status');
    if (!output) {
      output = el('div', '', 'native-status');
      output.setAttribute('role', 'status');
      output.setAttribute('translate', 'no');
      box.append(output);
    }
    output.textContent = message;
  };
  const save = (name, value, type = 'text/plain') => {
    const url = URL.createObjectURL(new Blob([value], { type }));
    const anchor = el('a');
    anchor.download = name;
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const key = name => 'gentelella-native-' + page + '-' + name;
  const read = (name, fallback = null) => {
    try { return JSON.parse(localStorage.getItem(key(name))) ?? fallback; } catch { return fallback; }
  };
  const write = (name, value) => {
    try { localStorage.setItem(key(name), JSON.stringify(value)); return true; } catch { return false; }
  };
  const demo = () => lang('Local demo · No data was sent.', 'Demo local · No se enviaron datos.', 'تجربة محلية · لم تُرسل أي بيانات.');
  const compose = () => link(lang('Compose message', 'Redactar mensaje', 'كتابة رسالة'), 'production/inbox.html#compose');

  function customize(origin) {
    const host = origin.closest('.card-body,.m-card,.dashboard-card-body,.recent-post-items,.alert-inner,.dd-demo-card,.pg-block,.drop-icon-wrap,.dropdown-triger,.card,.panel-body') || origin.parentElement.parentElement;
    const box = open(origin, lang('Customize example', 'Personalizar ejemplo', 'تخصيص المثال'), host);
    const preview = el('div', '', 'native-sample');
    box.append(preview);
    const caption = field(box, lang('Label', 'Etiqueta', 'النص'), text(origin) || label(origin));
    caption.maxLength = 100;
    const disabled = field(box, lang('Disabled', 'Desactivado', 'معطّل'), '', 'checkbox');
    const code = el('textarea', '', 'native-code');
    code.readOnly = true;
    code.rows = 3;
    code.dir = 'ltr';
    code.setAttribute('aria-label', 'HTML');
    const row = el('div', '', 'native-example-row');
    const copy = button(lang('Copy HTML', 'Copiar HTML', 'نسخ HTML'), async () => {
      try {
        await navigator.clipboard.writeText(code.value);
        status(box, lang('HTML copied.', 'HTML copiado.', 'تم نسخ HTML.'));
      } catch {
        code.focus();
        code.select();
        status(box, lang('Copy the selected HTML.', 'Copia el HTML seleccionado.', 'انسخ الشفرة المحددة.'));
      }
    });
    row.append(copy, button(lang('Download', 'Descargar', 'تنزيل'), () => save('component.html', code.value, 'text/html')));
    box.append(code, row);
    function render() {
      const sample = el('button', '', origin.className);
      sample.type = 'button';
      sample.disabled = disabled.checked;
      const icon = origin.querySelector('i,svg');
      if (icon) sample.append(icon.cloneNode(true), ' ');
      sample.append(caption.value);
      code.value = sample.outerHTML;
      sample.tabIndex = -1;
      preview.replaceChildren(sample);
      box.querySelector('.native-status')?.remove();
    }
    caption.addEventListener('input', render);
    disabled.addEventListener('change', render);
    render();
  }

  function wireSamples(container) {
    for (const host of all(container)) {
      for (const item of all('button, a[href="#"], a.alert-link[href=""], input[type="button"], input[type="submit"], input[type="reset"]', host)) {
        if (item.closest('.pagination,.nav,.modal,.btn-close,.native-example,.dropdown-toggle,.accordion,.toast,.btn-check,[role="tablist"]') ||
            item.matches('[data-action],[data-toggle],[data-dismiss],[data-bs-target],[data-copy],[data-tooltip],[aria-controls],[role="tab"],.chart-tab,.tab,.chip-close,.page-btn,[id]')) continue;
        if (item.matches('a') && !item.matches('.btn,.m-btn,.badge,.dropdown-item,.alert-link,.list-group-item,.card-link') && !item.closest('.dropdown-menu')) continue;
        const group = item.closest('.btn-group,.btn-group-vertical,.list-group,.dropdown-menu');
        click(item, () => {
          if (group && !group.querySelector('.dropdown-toggle,input')) {
            for (const option of all('button, a', group)) {
              option.classList.toggle('active', option === item);
              option.setAttribute(option.matches('a') ? 'aria-current' : 'aria-pressed', String(option === item));
            }
          }
          if (group?.matches('.dropdown-menu')) {
            const toggle = group.parentElement.querySelector('.dropdown-toggle');
            if (toggle && !toggle.matches('.dropdown-toggle-split')) {
              toggle.textContent = text(item);
              toggle.focus();
            }
            return;
          }
          if (!group || !group.matches('.list-group,.btn-group,.btn-group-vertical') || group.querySelector('.dropdown-toggle')) customize(item);
        });
      }
    }

    for (const nav of all('.card-body .nav')) {
      for (const tab of all('a.nav-link[href="#"]', nav)) click(tab, () => {
        for (const item of all('a.nav-link', nav)) {
          item.classList.toggle('active', item === tab);
          if (item === tab) item.setAttribute('aria-current', 'page');
          else item.removeAttribute('aria-current');
        }
      });
    }
    for (const pager of all('.pagination')) {
      const links = all('a[href="#"]', pager);
      const pages = links.filter(node => /^\d+/.test(label(node)));
      if (!pages.length) continue;
      let index = Math.max(0, pages.findIndex(node => node.closest('.active')));
      for (const node of links) {
        if (node.hasAttribute('onclick')) continue;
        node.addEventListener('click', event => {
          event.preventDefault();
          if (pages.includes(node)) index = pages.indexOf(node);
          else index = Math.min(pages.length - 1, Math.max(0, index + (links.indexOf(node) < links.indexOf(pages[0]) ? -1 : 1)));
          pages.forEach((item, i) => {
            item.parentElement.classList.toggle('active', i === index);
            if (i === index) item.setAttribute('aria-current', 'page');
            else item.removeAttribute('aria-current');
          });
          links.filter(n => !pages.includes(n)).forEach(n => {
            const before = links.indexOf(n) < links.indexOf(pages[0]);
            const edge = index === (before ? 0 : pages.length - 1);
            n.parentElement.classList.toggle('disabled', edge);
            n.setAttribute('aria-disabled', String(edge));
          });
        });
      }
    }
  }

  if (["form_buttons", "general_elements", "theme", "playground"].includes(page)) {
    wireSamples('.card-body,#buttons .pg-preview');
  }

  function forms() {
    const targets = all('form').filter(form => !form.closest('nav,header,aside,.navbar,.sidebar,.header-area,.header-wrap,.modal,.search-box') &&
      !form.matches('.form-header,.search-form,[role="search"]') && ['', '#'].includes(form.getAttribute('action') || ''));
    for (const form of targets) {
      const host = form.closest('.card-body,.dashboard-card-body,.recent-post-items') || form.parentElement;
      const fields = all('input,textarea,select', form).filter(item => !item.matches(':disabled,[type="hidden"],[type="submit"],[type="reset"],[type="button"]'));
      const payment = form.querySelector('#payment-button,#paymentAmount,#cc-number,#cardNumber');
      const sensitive = item => payment || item.type === 'password' || item.type === 'file' ||
        /pass|card|secret|cvv|cvc|cc-|token|pin|otp|expir|security/i.test([item.id, item.name, item.autocomplete, item.placeholder].join(' '));
      const visible = fields.filter(item => !sensitive(item));
      const choice = input => input.matches('[type="checkbox"],[type="radio"]');
      const entries = () => visible.map(input => choice(input) ? input.checked : input.value);
      function restore(name) {
        const saved = read(name);
        if (!Array.isArray(saved) || saved.length !== visible.length) return;
        visible.forEach((input, i) => {
          if (choice(input)) input.checked = saved[i] === true;
          else if (typeof saved[i] === 'string') input.value = saved[i];
        });
      }
      const project = form.querySelector('[name="client"],#client') && form.querySelector('[type="reset"]');
      const preferences = form.querySelector('#accountActive');
      const saved = () => lang('Saved in this browser.', 'Guardado en este navegador.', 'تم الحفظ في هذا المتصفح.');
      const failure = () => lang('Storage unavailable.', 'Almacenamiento no disponible.', 'التخزين غير متاح.');
      if (project) {
        restore('draft');
        project.type = 'button';
        click(project, () => status(host, write('draft', entries()) ? saved() : failure()));
      }
      if (preferences) restore('settings');
      const show = (origin, preview) => {
        if (!preview) {
          form.classList.add('was-validated');
          if (!form.reportValidity() || form.querySelector('.is-invalid')) return;
        }
        let title = preview ? lang('Preview', 'Vista previa', 'معاينة') : lang('Validation complete', 'Validación completada', 'اكتمل التحقق');
        if (payment) title = lang('Payment preview · No charge', 'Vista previa · Sin cargo', 'معاينة الدفع · بدون رسوم');
        if (preferences && !preview) title = write('settings', entries()) ? saved() : failure();
        if (project && !preview) {
          const projects = read('projects', []);
          if (!Array.isArray(projects) || !write('projects', [entries(), ...projects].slice(0, 50))) title = failure();
          else {
            write('draft', null);
            title = saved();
          }
        }
        const box = open(origin, title, host);
        box.append(el('div', demo()));
        for (const input of visible) {
          if (choice(input) && !input.checked) continue;
          const val = input.matches('select') ? Array.from(input.selectedOptions, text).join(', ') : input.value.trim();
          if (!val) continue;
          const name = text(input.labels?.[0]) || input.getAttribute('aria-label') || input.placeholder || input.name;
          const line = el('div');
          if (name) line.append(el('strong', name + ' '));
          if (!choice(input) || !name) line.append(val);
          else line.append('✓');
          box.append(line);
        }
        if (payment) {
          const amount = form.querySelector('#cc-payment,#paymentAmount');
          if (amount && /^\d+([.,]\d{1,2})?$/.test(amount.value)) box.append(el('strong', '$' + amount.value));
        }
        if (project) box.append(button(lang('Download projects', 'Descargar proyectos', 'تنزيل المشاريع'), () =>
          save('projects.json', JSON.stringify(read('projects', []), null, 2), 'application/json')));
        box.append(button(lang('Reset form', 'Restablecer formulario', 'إعادة ضبط النموذج'), () => form.reset()));
      };
      form.dataset.demoSubmit = 'false';
      form.addEventListener('submit', event => {
        event.preventDefault();
        show(event.submitter || form, false);
      });
      form.addEventListener('reset', () => {
        form.classList.remove('was-validated');
        close();
        if (preferences) setTimeout(() => restore('settings'));
      });
      const footer = form.closest('.card')?.querySelector(':scope > .card-footer');
      if (footer) for (const action of all('button:not([form])', footer)) {
        click(action, () => action.type === 'reset' ? form.reset() : show(action, false));
      }
      for (const item of all('button[type="button"]', form)) {
        if (/^(preview|vista previa)$/i.test(label(item))) click(item, () => show(item, true));
        if (/^(clear|cancel)$/i.test(label(item))) click(item, () => form.reset());
      }
    }
    for (const group of all('.input-group')) {
      const input = group.querySelector('input:not([type="file"])');
      if (!input) continue;
      for (const node of all('button:not([id]),.dropdown-item[href="#"]', group)) {
        if (node.closest('.dropdown-menu')) click(node, () => {
          input.value = text(node);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.focus();
        });
        else if (!node.form || node.type === 'button') {
          if (node.querySelector('.fa-eye,.bi-eye') || ['file','password'].includes(input.type) || input.closest('form')?.querySelector('#cc-number,#cardNumber,#payment-button,#paymentAmount')) continue;
          click(node, () => {
            if (/^(reset|clear|cancel)$/i.test(label(node))) input.value = '';
            else if (input.reportValidity() && input.value.trim()) {
              const box = open(node, label(node) || lang('Preview', 'Vista previa', 'معاينة'));
              box.append(el('div', input.value.trim()), el('div', demo()));
            }
            input.focus();
          });
        }
      }
    }
  }

  if (["form"].includes(page)) {
    forms();
  }

  function cards() {
    const destinations = [
      [/^(mail inbox|inbox|messages|send message|message|compose|talk to sales|contact sales)/i, 'production/inbox.html#compose'],
      [/^(notifications|recent activity|api reference)/i, 'production/user_management.html'],
      [/^(choose |upgrade|manage (plan|subscription)|get started|start 14-day|update card|buy package)/i, 'production/settings.html#billing'],
      [/^(new event)/i, 'production/calendar.html'],
      [/^(release notes|learn more|read$|quick start|migration guide|changelog|overview$|configuration$)/i, 'production/index.html?tool=templates'],
      [/^(view profile|profile|settings|invite)/i, 'production/user_management.html'],
      [/^(components|back to section|← back)/i, 'production/playground.html'],
      [/^(change password)/i, 'production/login.html'],
    ];
    const controls = all('.card a[href="#"],.card button,.m-card button,.m-card a[href="#"],.pricing-list a[href="#"],.pricing-tier button,.page-wrapper a[href="#"],.page-actions button,.invoice-buttons a');
    for (const [i, node] of controls.entries()) {
      if (node.closest('.modal,.nav,.pagination,.card-tools,nav,header,aside,.sidebar,.legacy-trigger,#legacy-prefs') || node.matches('[id],[data-action],[data-copy-code],[data-copy-all],[data-show-alert],[data-toggle],.chart-tab,.card-opt-btn,.btn-close,.dropdown-toggle')) continue;
      const title = label(node);
      const host = node.closest('.card,.m-card,.pricing-list,.pricing-tier') || node.parentElement;
      if (node.matches('.nav-link')) {
        click(node, () => {
          const group = node.closest('.nav') || node.parentElement;
          for (const other of all('.nav-link', group)) other.classList.toggle('active', other === node);
        });
      } else if (/^(follow|connect)$/i.test(title)) {
        const originalText = Array.from(node.childNodes).find(child => child.nodeType === 3 && child.data.trim());
        const initial = originalText?.data;
        const update = value => {
          node.setAttribute('aria-pressed', String(value));
          node.classList.toggle('active', value);
          if (originalText) originalText.data = value ? lang('Following', 'Siguiendo', 'تتابع') : initial;
        };
        update(read('follow-' + i, false));
        click(node, () => {
          const value = node.getAttribute('aria-pressed') !== 'true';
          update(value);
          write('follow-' + i, value);
        });
      } else if (/^dismiss$/i.test(title)) {
        click(node, () => (node.closest('.alert,.notice-card') || host).remove());
      } else if (/^print invoice/i.test(title)) click(node, () => window.print());
      else if (/^send invoice/i.test(title)) {
        click(node, () => {
          const box = open(node, title, host);
          box.append(el('div', demo()), button(lang('Save PDF', 'Guardar PDF', 'حفظ PDF'), () => window.print()), compose());
        });
      } else if (/^checkout$/i.test(title)) node.href = local('pages/ecommerce/checkout.html');
      else if (/^post$/i.test(title) && host.querySelector('textarea,input')) {
        const input = host.querySelector('textarea,input');
        click(node, () => {
          if (!input.value.trim()) return input.focus();
          const post = el('p', input.value.trim());
          post.setAttribute('translate', 'no');
          node.parentNode.append(post);
          input.value = '';
        });
      } else if (node.matches('.prc-list a')) {
        click(node, () => {
          const box = open(node, text(host.querySelector('h4')), host);
          box.append(el('strong', title), el('div', text(host.querySelector('li.bold'))), el('div', demo()));
          box.append(link(lang('Review billing', 'Ver facturación', 'عرض الفواتير'), 'production/settings.html#billing'));
        });
      } else {
        const target = destinations.find(([pattern]) => pattern.test(title));
        if (target) click(node, () => location.assign(local(/^(mail inbox|inbox)/i.test(title) ? 'production/inbox.html' : target[1])));
        else if (node.matches('a[href="#"],.btn,.m-btn') && !node.closest('form,.input-group,.dropdown-menu')) {
          click(node, () => {
            const box = open(node, title || lang('Details', 'Detalles', 'تفاصيل'), host);
            const summary = all('h2,h3,h4,h5,h6,p,li', host).map(text).filter(Boolean);
            box.append(el('div', summary.join(' · ') || text(host)), compose());
          });
        }
      }
    }
  }

  if (["pricing_tables", "level2"].includes(page)) {
    cards();
  }

  function helpLinks() {
    for (const item of all('a[href="#"],button[type="button"],.auth-social-btn,.login-other a,.auth-card button:not([type="submit"])')) {
      if (item.closest('header,nav,aside,#legacy-prefs,.legacy-trigger,.sidebar')) continue;
      const title = label(item);
      const provider = item.matches('[data-provider],.fb-login,.google-login') || item.querySelector('.fa-google,.fa-facebook,.fa-facebook-f,.fa-github,.fa-twitter,.fa-x-twitter') ||
        /^(?:(sign (?:up|in)|continue|log in) with )?(google|github|microsoft|facebook|twitter)$/i.test(title);
      const details = /^(terms|privacy|términos|privacidad)/i.test(title);
      if (provider || details) {
        if (provider && !title) {
          const icon = item.querySelector('i')?.className || item.className;
          item.setAttribute('aria-label', /google/.test(icon) ? 'Google' : /facebook/.test(icon) ? 'Facebook' : 'X');
        }
        click(item, () => {
          const box = open(item, title || lang('Sign in', 'Acceder', 'تسجيل الدخول'),
            item.closest('.auth-card,.login-box form,.login-box-s2 form,.nk-auth-card,.card-body,.login-content,.auth-body,.login-form,.dashboard-card,main') || item.parentElement.parentElement);
          if (provider) {
            box.append(el('div', lang('Social sign-in requires a configured OAuth provider. Try a local demo account instead.', 'El acceso social requiere configurar OAuth. Prueba una cuenta local de demostración.', 'يتطلب الدخول الاجتماعي إعداد OAuth. جرّب حسابًا محليًا تجريبيًا.')));
            box.append(link(lang('Demo account', 'Cuenta de prueba', 'حساب تجريبي'), 'production/login.html'));
          } else {
            box.append(el('div', lang('Template preview. Use sample information only. Local demo data stays in this browser and can be removed by clearing site data. Add your own policies before launch.', 'Vista previa. Utiliza solo datos de prueba. Puedes eliminar los datos locales borrando los datos del sitio. Añade tus políticas antes de publicar.', 'معاينة للقالب. استخدم بيانات تجريبية فقط. يمكنك حذف البيانات المحلية بمسح بيانات الموقع. أضف سياساتك قبل النشر.')));
          }
        });
      }
      if (/^(forgot password|switch user)/i.test(title)) {
        item.href = local(/^forgot/i.test(title) ? 'forgot-password.html' : 'login.html');
      }
      if (/^(← )?go back$/i.test(title)) click(item, () => {
        if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back();
        else location.href = local('production/index.html');
      });
      if (/try again/i.test(title)) click(item, () => location.reload());
      if (/^(contact support|report problem|notify me|@cooladmin|status\.cooladmin)/i.test(title)) {
        click(item, () => {
          const box = open(item, title, item.closest('main,.error-page-wrap') || item.parentElement);
          box.append(el('div', demo()), compose());
          box.append(button(lang('Download page details', 'Descargar detalles', 'تنزيل التفاصيل'), () =>
            save('page.txt', [document.title, location.pathname, new Date().toISOString()].join('\n'))));
          box.append(link(lang('Dashboard', 'Panel', 'لوحة التحكم'), 'production/index.html'));
        });
      }
    }
  }

  if (["login", "register", "page_404", "page_500", "lock_screen", "verify_2fa"].includes(page)) {
    helpLinks();
  }

  // Reuse the local demo account store. No real credentials or email service.
  function accountForms() {
    const form = document.querySelector('.login-area form,.login-box form,.login-box-s2 form,.auth-card form,.card-body form');
    if (!form) return;
    const signup = page.includes('register');
    const email = form.querySelector('input[type="email"]');
    const passwords = all('input[type="password"]', form);
    const name = form.querySelector('input[type="text"]');
    const checkbox = form.querySelector('input[type="checkbox"]');
    const submit = form.querySelector('[type="submit"]');
    if (!submit) return;
    form.dataset.demoSubmit = 'false';
    form.removeAttribute('onsubmit');
    for (const input of [email, name, ...passwords].filter(Boolean)) input.required = true;
    if (signup && checkbox) checkbox.required = true;
    if (passwords[0] && (signup || page === 'reset-pass')) {
      passwords[0].minLength = 12;
      passwords[0].maxLength = 128;
      passwords[0].placeholder = lang('12–128 characters', '12–128 caracteres', 'من 12 إلى 128 حرفًا');
    }
    const note = el('div', '', 'native-status');
    note.setAttribute('translate', 'no');
    note.setAttribute('role', 'status');
    form.append(note);
    const hint = () => {
      note.textContent = lang('Local demo · Use sample credentials only.', 'Demo local · Usa solo datos de prueba.', 'تجربة محلية · استخدم بيانات تجريبية فقط.');
    };
    hint();
    window.addEventListener('legacychange', hint);
    const signIn = () => link(lang('Sign in', 'Acceder', 'تسجيل الدخول'), 'production/login.html');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      if (passwords[1] && passwords[0].value !== passwords[1].value) {
        note.textContent = lang('Passwords do not match.', 'Las contraseñas no coinciden.', 'كلمتا المرور غير متطابقتين.');
        passwords[1].focus();
        return;
      }
      if (!passwords.length || page === 'reset-pass' || page === 'forgot_password') {
        note.textContent = lang('Reset preview only. Connect an email service and a server to change a password.', 'Solo vista previa. Conecta un servidor y un servicio de correo para cambiar la contraseña.', 'معاينة فقط. اربط خادمًا وخدمة بريد لتغيير كلمة المرور.');
        note.append(' ', signIn());
        form.reset();
        return;
      }
      submit.disabled = true;
      try {
        const [{ getSession, startSession }, { registerAccount, verifyAccount }] = await Promise.all([
          import('./auth-session.js'), import('./auth-store.js'),
        ]);
        const address = email?.value || getSession()?.email;
        if (!address) {
          note.textContent = lang('Sign in to a local demo account first.', 'Inicia sesión con una cuenta de prueba.', 'سجّل الدخول إلى حساب تجريبي أولاً.');
          note.append(' ', signIn());
          return;
        }
        const credentials = { email: address, password: passwords[0].value };
        const account = signup ? await registerAccount({
          ...credentials, name: name.value, workspace: 'local-' + crypto.randomUUID(),
        }) : await verifyAccount(credentials);
        startSession(account, !signup && Boolean(checkbox?.checked));
        location.assign(local('production/index.html'));
      } catch (error) {
        note.textContent = signup ?
          lang(error.field ? error.message : 'Could not save this demo account.', 'No se pudo crear la cuenta. Comprueba los datos y el almacenamiento local.', 'تعذر إنشاء الحساب. تحقق من البيانات والتخزين المحلي.') :
          lang('Check your local demo email and password.', 'Comprueba el correo y la contraseña de prueba.', 'تحقق من البريد وكلمة المرور التجريبيين.');
        note.append(' ', link(lang('Create account', 'Crear cuenta', 'إنشاء حساب'), 'production/register.html'));
      } finally {
        submit.disabled = false;
      }
    });
  }

  if (["login", "register", "lock_screen"].includes(page)) {
    accountForms();
  }

  if (page === 'map') {
    const trigger = document.querySelector('.page-actions button');
    const card = document.querySelector('.visitor-row').closest('.card');
    const rows = all('.visitor-row', card);
    click(trigger, () => {
      const box = open(trigger, label(trigger), card);
      card.querySelector('.card-body').before(box);
      const query = field(box, lang('City', 'Ciudad', 'المدينة'));
      const min = field(box, lang('Minimum customers', 'Mínimo de clientes', 'الحد الأدنى للعملاء'), '0', 'number');
      min.min = '0';
      function update() {
        rows.forEach(row => {
          const visible = text(row.querySelector('.visitor-name')).toLowerCase().includes(query.value.toLowerCase()) &&
            Number(text(row.querySelector('.visitor-pct'))) >= Number(min.value);
          row.style.display = visible ? '' : 'none';
          row.dispatchEvent(new CustomEvent('filtercity', { detail: visible }));
        });
        status(box, rows.filter(row => row.style.display !== 'none').length + ' / ' + rows.length);
      }
      query.addEventListener('input', update);
      min.addEventListener('input', update);
      box.append(button(lang('Reset', 'Restablecer', 'إعادة ضبط'), () => {
        query.value = '';
        min.value = '0';
        update();
      }));
      query.focus();
    });
  }
  if (page === 'faq') {
    for (const tile of all('.faq-card')) click(tile, () => {
      const tab = all('#faq-cats button').find(node => node.dataset.cat === tile.hash.slice(1));
      if (!tab) return;
      tab.click();
      tab.scrollIntoView({ block: 'center' });
      tab.focus({ preventScroll: true });
    });
    const [chat, phone] = all('.contact-channel[href="#"]');
    if (chat) chat.href = local('production/chat.html');
    click(phone, () => {
      const box = open(phone, text(phone.querySelector('.title')));
      box.append(el('div', demo()), link(lang('Schedule call', 'Programar llamada', 'جدولة مكالمة'), 'production/calendar.html'));
    });
  }
  if (page === 'form_buttons') {
    for (const tab of all('.chart-tabs button')) click(tab, () => {
      for (const node of tab.parentElement.children) {
        node.classList.toggle('active', node === tab);
        node.setAttribute('aria-pressed', String(node === tab));
      }
    });
  }
  if (page === 'file_manager') {
    for (const node of all('main button')) {
      if (/^upgrade plan/i.test(label(node))) click(node, () => location.assign(local('production/pricing_tables.html')));
    }
  }

  if (page === 'verify_2fa') {
    const form = document.getElementById('otp-form');
    const inputs = all('.otp-input', form);
    const issue = () => {
      const code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
      const box = open(form.querySelector('button'), lang('Demo code', 'Código de prueba', 'رمز تجريبي'), form.parentElement);
      box.append(el('strong', code), el('div', demo()));
      inputs.forEach(node => { node.value = ''; });
      form.dataset.sample = code;
      inputs[0].focus();
    };
    click(document.getElementById('resend-code'), issue);
    click(document.querySelector('.auth-card a[href="#"]:not(#resend-code)'), issue);
    form.addEventListener('submit', event => {
      if (form.dataset.sample && inputs.map(node => node.value).join('') !== form.dataset.sample) {
        event.preventDefault();
        event.stopImmediatePropagation();
        status(form, lang('Check the demo code.', 'Comprueba el código.', 'تحقق من الرمز التجريبي.'));
      }
    }, true);
  }
  if (page === 'pricing_tables') {
    const tabs = all('.page-actions .chart-tab');
    const prices = all('.pricing-tier .price').map(node => ({ node, price: Number(text(node).replace('$', '')) }));
    tabs.forEach((tab, i) => click(tab, () => {
      tabs.forEach(other => {
        other.classList.toggle('active', other === tab);
        other.setAttribute('aria-pressed', String(other === tab));
      });
      for (const { node, price } of prices) {
        if (Number.isFinite(price)) node.textContent = new Intl.NumberFormat(document.documentElement.lang, {
          style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
        }).format(price * (i ? 0.8 : 1));
      }
    }));
  }
  if (page === 'form') {
    const input = document.getElementById('avatar');
    const picker = input.closest('label');
    const trigger = picker.parentElement.querySelector('button');
    click(trigger, () => input.click());
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5000000) {
        status(picker.parentElement, 'JPG, PNG, WebP · 5 MB');
        return;
      }
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => {
        picker.querySelector('img')?.remove();
        picker.prepend(image);
        URL.revokeObjectURL(url);
      };
      image.onerror = () => URL.revokeObjectURL(url);
      image.alt = '';
      image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
      image.src = url;
    });
  }
  if (page === 'form_wizards') {
    const steps = all('.wizard-panel');
    const fields = all('.wizard-panel input:not([type="password"]),.wizard-panel textarea');
    const next = document.getElementById('next-btn');
    const exit = next.previousElementSibling;
    const data = read('draft', []);
    if (Array.isArray(data)) fields.forEach((input, i) => {
      if (typeof data[i] === 'boolean') input.checked = data[i];
      else if (typeof data[i] === 'string') input.value = data[i];
    });
    const serialize = () => fields.map(input => input.type === 'radio' ? input.checked : input.value);
    click(exit, () => {
      if (write('draft', serialize())) location.assign(local('production/index.html'));
    });
    next.addEventListener('click', event => {
      const step = document.querySelector('.wizard-panel.active');
      const index = steps.indexOf(step);
      const invalid = all('input:not([type="radio"])', step).find(input => {
        input.required = true;
        if (input.type === 'password') input.minLength = 8;
        return !input.reportValidity();
      });
      if (invalid) {
        event.stopImmediatePropagation();
        return;
      }
      if (index === 2) {
        const summary = all('li', steps[3]);
        summary[0].querySelector('strong').textContent = fields[2].value;
        const plan = text(steps[1].querySelector('input:checked + span strong'));
        summary[1].textContent = fields[3].value + ' · ' + plan;
        summary[2].querySelector('strong').textContent = String(steps[2].querySelector('textarea').value.split(/\s+/).filter(Boolean).length);
      }
      if (index === 3) {
        write('workspace', serialize());
        write('draft', null);
        const box = open(next, demo(), steps[3]);
        box.append(link(lang('Open dashboard', 'Abrir panel', 'فتح لوحة التحكم'), 'production/index.html'));
      }
    }, true);
  }
  if (page === 'form_upload') {
    const drop = document.getElementById('dz');
    const files = document.getElementById('file');
    const list = document.querySelector('.upload-row').parentElement;
    const card = list.closest('.card');
    const update = () => {
      card.querySelector('.card-subtitle').textContent = all('.upload-row', list).length + ' · ' + demo();
    };
    click(card.querySelector('.card-header button'), () => {
      list.replaceChildren();
      update();
    });
    list.addEventListener('click', event => {
      const row = event.target.closest('.upload-row');
      if (row && event.target.closest('button')) {
        row.remove();
        update();
      }
    });
    const add = items => {
      for (const file of items) {
        if (!['image/jpeg','image/png','application/pdf'].includes(file.type) || file.size > 50 * 1024 * 1024) {
          status(drop.parentElement, 'PNG, JPG, PDF · 50 MB');
          continue;
        }
        const row = el('div', '', 'upload-row');
        row.setAttribute('translate', 'no');
        const name = el('div', file.name, 'cell-strong');
        name.style.overflowWrap = 'anywhere';
        row.append(el('div', file.type.split('/')[1].toUpperCase(), 'icon'), name,
          el('span', Math.ceil(file.size / 1024) + ' KB'), el('button', lang('Remove', 'Quitar', 'إزالة'), 'native-action'));
        list.prepend(row);
      }
      files.value = '';
      update();
    };
    files.addEventListener('change', () => add(files.files));
    drop.addEventListener('drop', event => add(event.dataTransfer.files));
    document.addEventListener('paste', event => {
      if (event.clipboardData?.files.length) add(event.clipboardData.files);
    });
  }
  if (page === 'media_gallery') {
    const grid = document.getElementById('media-grid');
    const [filter, upload] = all('.page-actions button');
    const input = el('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.multiple = true;
    click(upload, () => input.click());
    input.addEventListener('change', () => {
      for (const file of input.files) {
        if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10000000) {
          status(grid.parentElement, 'JPG, PNG, WebP · 10 MB');
          continue;
        }
        const tile = el('div', '', 'media-tile');
        tile.setAttribute('translate', 'no');
        const meta = el('div', '', 'meta');
        meta.append(el('span', file.name), el('span', Math.ceil(file.size / 1024) + ' KB', 'size'));
        tile.append(meta);
        tile.style.background = 'center / cover url("' + URL.createObjectURL(file) + '")';
        grid.prepend(tile);
      }
      input.value = '';
    });
    click(filter, () => {
      const box = open(filter, label(filter), grid.parentElement);
      grid.before(box);
      const query = field(box, lang('Filename', 'Archivo', 'اسم الملف'));
      query.addEventListener('input', () => {
        for (const tile of grid.children) tile.hidden = !text(tile).toLowerCase().includes(query.value.toLowerCase());
      });
      const reset = () => { for (const tile of grid.children) tile.hidden = false; };
      box.querySelector('button').addEventListener('click', reset);
      box.addEventListener('keydown', event => { if (event.key === 'Escape') reset(); });
      query.focus();
    });
  }
  if (page === 'chat') {
    const rail = document.getElementById('chat-conversations');
    const chat = rail.chat;
    const input = document.getElementById('chat-input');
    const search = document.querySelector('.chat-rail-search input');
    const tabs = all('.chat-rail-tabs button');
    const [find, create] = all('.page-actions button');
    const layout = rail.closest('.chat-layout');
    const records = read('threads', {});
    const filter = () => {
      const mode = tabs.findIndex(node => node.classList.contains('active'));
      for (const node of rail.children) {
        const item = chat.conversations.find(row => row.id === Number(node.dataset.id));
        node.hidden = !item || (mode === 1 && !item.unread) || (mode === 2 && !item.group) ||
          ![item.name, item.preview, ...chat.threads[item.id].map(row => row.text)].join(' ').toLowerCase().includes(search.value.toLowerCase());
      }
    };
    const persist = () => {
      write('threads', chat.threads);
      write('contacts', chat.conversations.map(row => ({ id: row.id, name: row.name, unread: row.unread })));
      write('active', chat.active);
      filter();
    };
    const saved = read('contacts', []);
    if (Array.isArray(saved)) for (const row of saved) {
      if (!row || !Number.isSafeInteger(row.id) || typeof row.name !== 'string') continue;
      const item = chat.conversations.find(contact => contact.id === row.id);
      if (item) item.unread = Number(row.unread) || 0;
      else chat.conversations.unshift({ id: row.id, name: row.name, initials: row.name.slice(0, 2), preview: '', time: '', color: 'blue' });
    }
    for (const item of chat.conversations) {
      const messages = records?.[item.id];
      if (Array.isArray(messages)) {
        const valid = messages.filter(row => row && typeof row.text === 'string' && typeof row.time === 'string');
        chat.threads[item.id] = valid;
        item.preview = valid.at(-1)?.text || '';
      }
      chat.threads[item.id] ||= [];
    }
    const last = read('active');
    if (chat.conversations.some(item => item.id === last)) chat.select(last);
    search.addEventListener('input', filter);
    tabs.forEach(tab => click(tab, () => {
      tabs.forEach(node => node.classList.toggle('active', node === tab));
      filter();
    }));
    click(find, () => {
      layout.classList.toggle('native-show-rail');
      if (search.getClientRects().length) search.focus();
    });
    rail.addEventListener('chatselect', () => {
      layout.classList.remove('native-show-rail');
      persist();
    });
    rail.addEventListener('chatmessage', persist);
    click(create, () => {
      const box = open(create, label(create), layout.parentElement.parentElement);
      layout.parentElement.before(box);
      const name = field(box, lang('Name', 'Nombre', 'الاسم'));
      name.required = true;
      name.maxLength = 64;
      box.append(button(lang('Start conversation', 'Iniciar chat', 'بدء محادثة'), () => {
        if (!name.reportValidity() || !name.value.trim()) return;
        const id = Date.now();
        chat.conversations.unshift({ id, name: name.value.trim(), initials: name.value.trim().slice(0, 2), color: 'blue', time: '', preview: '' });
        chat.threads[id] = [];
        search.value = '';
        tabs[0].click();
        chat.select(id);
        close(false);
        input.focus();
      }));
      name.focus();
    });
    const [attach, emoji] = all('.chat-composer .composer-btn');
    const picker = el('input');
    picker.type = 'file';
    click(attach, () => picker.click());
    picker.addEventListener('change', () => {
      if (picker.files[0]) input.value += ' 📎 ' + picker.files[0].name;
      input.focus();
    });
    click(emoji, () => {
      input.value += ' 🙂';
      input.focus();
    });
    const actions = all('.chat-thread-actions button');
    actions.forEach((node, i) => click(node, () => {
      if (i === 2) {
        save('chat.txt', chat.threads[chat.active].map(row => row.time + ' · ' + row.text).join('\n'));
      } else {
        const box = open(node, label(node), layout.parentElement.parentElement);
        layout.parentElement.before(box);
        box.append(el('div', lang('Calls require a connected provider. Schedule a meeting in the calendar.', 'Las llamadas requieren un proveedor. Programa una reunión en el calendario.', 'تتطلب المكالمات مزود خدمة. حدد اجتماعًا في التقويم.')));
        box.append(link(lang('Calendar', 'Calendario', 'التقويم'), 'production/calendar.html'));
      }
    }));
    rail.dispatchEvent(new Event('chatready'));
  }

};
