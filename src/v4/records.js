import { showModal } from './modal.js';
import { showToast } from './toast.js';
import { el, t, find, all, fields, compose, read, save, download } from './action-base.js';

const name = () => t('Name', 'Nombre', 'الاسم');
function readCsv(text) {
  // CSV with a single record per line. Quoted cells may include commas or escaped quotes.
  const lines = text.trim().split(/\r?\n/);
  function parse(line) {
    const cells = [];
    let quoted = false;
    let value = '';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && quoted && line[i + 1] === '"') {
        value += '"';
        i++;
      } else if (ch === '"') {
        quoted = !quoted;
      } else if (ch === ',' && !quoted) {
        cells.push(value.trim());
        value = '';
      } else {
        value += ch;
      }
    }
    if (quoted) {
      throw new Error('Unclosed quote');
    }
    cells.push(value.trim());
    return cells;
  }
  const keys = parse(lines.shift()).map(key => key.toLowerCase());
  const records = lines.filter(Boolean).map(line => {
    const cells = parse(line);
    return ['name', 'email', 'role'].map(key => cells[keys.indexOf(key)]);
  });
  if (
    !records.length ||
    records.length > 250 ||
    records.some(([who, email]) => !who || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
  ) {
    throw new Error('Invalid contact');
  }
  return records;
}

function contacts(actions) {
  const grid = find('#contacts-grid');
  const template = grid.firstElementChild.cloneNode(true);
  function insert([who, email, role]) {
    const item = template.cloneNode(true);
    item.removeAttribute('data-idx');
    item.translate = false;
    find('.av', item).textContent = who[0];
    find('.name', item).textContent = who;
    find('.role', item).textContent = role || email;
    all('strong', item).forEach(n => (n.textContent = '0'));
    item.onclick = event => {
      event.stopPropagation();
      if (event.target.closest('[data-action=message]')) {
        compose({ to: email });
        return;
      }
      showModal({
        title: t('Contact', 'Contacto', 'جهة الاتصال'),
        body: el('p', '', [who, email, role].filter(Boolean).join(' · '))
      });
    };
    grid.prepend(item);
  }
  read('contacts').forEach(insert);
  function append(records) {
    const data = read('contacts');
    const seen = new Set(data.map(row => row[1].toLowerCase()));
    for (const [, email] of records) {
      if (seen.has(email.toLowerCase())) {
        showToast(t('Duplicate email', 'Correo duplicado', 'بريد مكرر'), { variant: 'error' });
        return false;
      }
      seen.add(email.toLowerCase());
    }
    if (!save('contacts', [...data, ...records])) {
      return false;
    }
    records.forEach(insert);
    return true;
  }
  actions.invite = () =>
    fields(
      t('Local invitation', 'Invitación local', 'دعوة محلية'),
      [[name()], ['Email', 'email'], [t('Role', 'Rol', 'الدور'), ['Member', 'Admin', 'Editor']]],
      row => append([row])
    );
  actions.import = () => {
    const control = el('input', 'form-control');
    control.type = 'file';
    control.accept = '.csv,text/csv';
    const body = el('div', '');
    const status = el(
      'p',
      '',
      t(
        'CSV columns · name, email, role',
        'Columnas CSV · name, email, role',
        'أعمدة CSV · name, email, role'
      )
    );
    body.append(control, status);
    let records = [];
    control.onchange = async () => {
      records = [];
      try {
        const file = control.files[0];
        if (!file || file.size > 250000) {
          throw new Error('File size');
        }
        records = readCsv(await file.text());
        status.textContent = records.length + ' ' + t('contacts', 'contactos', 'جهات اتصال');
      } catch {
        status.textContent = t(
          'Check CSV · name, email, role · 250 rows max',
          'Verifica el CSV · 250 filas máximo',
          'تحقق من CSV · 250 صفًا كحد أقصى'
        );
      }
    };
    showModal({
      title: t('Import CSV', 'Importar CSV', 'استيراد CSV'),
      body,
      actions: [
        {
          label: t('Import', 'Importar', 'استيراد'),
          variant: 'primary',
          action: () => !!records.length && append(records)
        }
      ]
    });
  };
}
function projects(actions) {
  const grid = find('#projects-grid');
  const template = grid.firstElementChild.cloneNode(true);
  function insert([title, client, description, due], id) {
    const button = template.cloneNode(true);
    button.removeAttribute('data-idx');
    button.translate = false;
    find('.title', button).textContent = title;
    find('.client', button).textContent = client;
    find('.desc', button).textContent = description;
    find('.bar', button).style.width = '0%';
    find('.cell-strong', button).textContent = '0%';
    find('.footer-row span', button).textContent = due;
    find('.avatars', button).replaceChildren();
    button.onclick = event => {
      event.stopPropagation();
      location.href = 'project_detail.html?local=' + id;
    };
    grid.prepend(button);
  }
  read('projects').forEach(insert);
  actions.project = () =>
    fields(
      t('New project', 'Nuevo proyecto', 'مشروع جديد'),
      [
        [name()],
        [t('Client', 'Cliente', 'العميل')],
        [t('Description', 'Descripción', 'الوصف'), 'textarea'],
        [t('Due', 'Fecha', 'الموعد'), 'date']
      ],
      row => {
        const data = read('projects');
        if (!save('projects', [...data, row])) {
          return false;
        }
        insert(row, data.length);
        all('.project-card').forEach(node => (node.style.display = ''));
      }
    );
  actions.filters = () => {
    const cards = all('.project-card');
    const any = t('All', 'Todos', 'الكل');
    const statuses = [...new Set(cards.map(card => find('.status', card).textContent))];
    fields(
      t('Filters', 'Filtros', 'الفلاتر'),
      [[t('Status', 'Estado', 'الحالة'), [any, ...statuses]]],
      ([value]) =>
        cards.forEach(
          card =>
            (card.style.display =
              value === any || find('.status', card).textContent === value ? '' : 'none')
        )
    );
  };
}
function projectDetail(actions) {
  const local = new URLSearchParams(location.search).get('local');
  const key = 'project.' + (local || 'acme');
  const project = read('projects')[local];
  const overview = find('.page-wrapper .card .card-body');
  if (project) {
    find('.page-title').textContent = project[0];
    overview.textContent = project[2];
  }
  if (read(key)[0]) {
    overview.textContent = read(key)[0];
  }
  actions.update = () =>
    fields(
      t('Update', 'Actualizar', 'تحديث'),
      [[t('Overview', 'Resumen', 'نظرة عامة'), 'textarea', overview.textContent.trim()]],
      data => {
        if (!save(key, data)) {
          return false;
        }
        overview.textContent = data[0];
      }
    );
  const task = find('.todo-row');
  const list = task.parentElement;
  const template = find('.todo-row:not(.done)').cloneNode(true);
  if (project) {
    list.replaceChildren();
  }
  function add(text) {
    const row = template.cloneNode(true);
    find('.todo-text', row).textContent = text;
    list.append(row);
  }
  const tasks = key + '.tasks';
  read(tasks).forEach(add);
  function update() {
    const rows = all('.todo-row', list);
    const completed = rows.filter(row => row.classList.contains('done')).length;
    find('.card-subtitle', list.closest('.card')).textContent = completed + ' / ' + rows.length;
    rows.forEach(row =>
      find('.todo-cb', row).setAttribute('aria-checked', String(row.classList.contains('done')))
    );
  }
  function bind() {
    all('.todo-cb', list).forEach((cb, index) => {
      const done = read(tasks + '.done')[index] ?? cb.classList.contains('done');
      cb.classList.toggle('done', done);
      cb.parentElement.classList.toggle('done', done);
      cb.tabIndex = 0;
      cb.setAttribute('role', 'checkbox');
      cb.setAttribute('aria-label', find('.todo-text', cb.parentElement).textContent);
      cb.onkeydown = event => {
        if (event.key === ' ') {
          event.preventDefault();
          cb.click();
        }
      };
    });
    update();
  }
  bind();
  document.addEventListener('click', event => {
    if (event.target.closest('.todo-cb')) {
      window.queueMicrotask(() => {
        update();
        save(
          tasks + '.done',
          all('.todo-row', list).map(row => row.classList.contains('done'))
        );
      });
    }
  });
  actions.task = () =>
    fields(
      t('Add task', 'Añadir tarea', 'إضافة مهمة'),
      [[t('Task', 'Tarea', 'المهمة')]],
      ([value]) => {
        if (!save(tasks, [...read(tasks), value])) {
          return false;
        }
        add(value);
        bind();
      }
    );
}
export function bindDirectory(page, actions) {
  ({ contacts, projects, project_detail: projectDetail })[page](actions);
}

function avatar(node, upload, remove) {
  const fallback = node.textContent;
  function render() {
    const image = read('avatar')[0];
    node.textContent = fallback;
    if (/^data:image\/(jpeg|gif|png);base64,/.test(image)) {
      const img = el('img', '');
      img.alt = '';
      img.src = image;
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:inherit';
      node.replaceChildren(img);
    }
  }
  upload.onclick = () => {
    const input = el('input', '');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/gif';
    input.onchange = () => {
      const file = input.files[0];
      if (!file) {
        return;
      }
      if (file.size > 2000000 || !input.accept.split(',').includes(file.type)) {
        showToast('JPEG / PNG / GIF · 2 MB', { variant: 'error' });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (save('avatar', [reader.result])) {
          render();
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };
  if (remove) {
    remove.onclick = () => {
      if (save('avatar', [])) {
        render();
      }
    };
  }
  render();
}
export function bindProfile(page, actions) {
  if (page === 'settings') {
    avatar(find('.profile-preview'), ...all('.profile-control button'));
    for (const link of all('#billing a[href="#"]')) {
      link.onclick = event => {
        event.preventDefault();
        download(
          'invoice.txt',
          find('.device', link.parentElement).textContent +
            '\n' +
            find('.meta', link.parentElement).textContent
        );
      };
    }
    const [change, cancel] = all('#billing .billing-current button');
    change.onclick = () => {
      location.href = 'pricing_tables.html';
    };
    const plan = find('.plan-meta');
    const initial = plan.textContent;
    function refresh() {
      const isPaused = read('pause')[0];
      plan.textContent = isPaused
        ? t('Demo · Cancelled', 'Demo · Cancelado', 'تجربة · تم الإلغاء')
        : initial;
      cancel.textContent = isPaused
        ? t('Restore', 'Restaurar', 'استعادة')
        : t('Cancel', 'Cancelar', 'إلغاء');
    }
    cancel.onclick = () => {
      if (save('pause', [!read('pause')[0]])) {
        refresh();
      }
    };
    refresh();
    const device = find('#billing .session-row .device');
    const method = () => {
      if (read('method')[0]) {
        device.textContent = read('method')[0];
      }
    };
    find('#billing .session-row button').onclick = () =>
      fields(
        t('Demo method', 'Método de prueba', 'طريقة تجريبية'),
        [[t('Method', 'Método', 'الطريقة'), ['Visa •••• 4242', 'Mastercard •••• 4444']]],
        row => {
          if (!save('method', row)) {
            return false;
          }
          method();
        }
      );
    method();
    return;
  }
  const summary = find('.row.col-4-8 .card-body');
  avatar(summary.firstElementChild, find('button', summary));
  const nodes = all('#firstName,#lastName,#email2,#phone,#role,#bio', find('.page-wrapper'));
  const toggles = all('.toggle-row .toggle');
  const original = nodes.map(node => node.value),
    defaults = toggles.map(node => node.classList.contains('on'));
  function apply() {
    const [values = original, status = defaults] = read('profile');
    nodes.forEach((node, i) => (node.value = values[i]));
    toggles.forEach((node, i) => node.classList.toggle('on', status[i]));
    summary.children[1].textContent = values[0] + ' ' + values[1];
    summary.children[2].textContent = values[4];
    const percent = Math.round((values.filter(Boolean).length * 100) / values.length);
    find('.ring-center').firstChild.textContent = String(percent);
    find('.ring-fill').setAttribute('stroke-dashoffset', String(214 * (1 - percent / 100)));
  }
  find('#email2').required = true;
  actions.cancel = apply;
  actions.save = () => {
    if (
      nodes.every(node => node.reportValidity()) &&
      save('profile', [
        nodes.map(node => node.value),
        toggles.map(node => node.classList.contains('on'))
      ])
    ) {
      apply();
      showToast(t('Saved locally', 'Guardado localmente', 'تم الحفظ محليًا'));
    }
  };
  apply();
  const [cancel, submit] = all('.form-actions button');
  cancel.onclick = apply;
  submit.onclick = actions.save;
  find('.ring-link').onclick = event => {
    event.preventDefault();
    (nodes.find(node => !node.value) || nodes[0]).focus();
  };
  const table = find('main table');
  const revoke = all('tbody button', table);
  function sessions() {
    const removed = read('sessions');
    revoke.forEach((button, i) => {
      button.closest('tr').hidden = removed.includes(i);
    });
    find('.card-header button', table.closest('.card')).disabled = revoke.every(
      button => button.closest('tr').hidden
    );
  }
  revoke.forEach(
    (button, i) =>
      (button.onclick = () => {
        if (save('sessions', [...read('sessions'), i])) {
          sessions();
        }
      })
  );
  find('.card-header button', table.closest('.card')).onclick = () => {
    if (
      save(
        'sessions',
        revoke.map((_, i) => i)
      )
    ) {
      sessions();
    }
  };
  sessions();
  const more = find('.card-header a[href="#"]');
  if (more) {
    more.href = 'projects.html';
  }
  all('.profile-provider').forEach((row, i) => {
    const button = find('button', row);
    const badge = find('.status', row) || el('span', 'status status-green');
    button.before(badge);
    const initial = i < 2;
    const draw = () => {
      const active = read('connection.' + i)[0] ?? initial;
      badge.textContent = t('Connected', 'Conectado', 'متصل');
      badge.hidden = !active;
      badge.style.display = active ? '' : 'none';
      button.classList.toggle('btn-primary', !active);
      button.classList.toggle('btn-outline', active);
      button.textContent = active
        ? t('Disconnect', 'Desconectar', 'قطع الاتصال')
        : t('Connect', 'Conectar', 'اتصال');
      button.onclick = () => {
        if (save('connection.' + i, [!active])) {
          draw();
          showToast(t('Local demo only', 'Solo demostración local', 'تجربة محلية فقط'));
        }
      };
    };
    draw();
  });
}

function cart(name, value) {
  const items = [...read('cart'), [name, value]];
  if (!save('cart', items)) {
    return;
  }
  const body = el('div', '');
  const total = items.reduce((sum, row) => sum + row[1], 0);
  for (const [label, amount] of items) {
    body.append(el('p', '', label + ' · $' + amount));
  }
  body.append(
    el('strong', '', '$' + total),
    el('p', '', t('Demo only · No payment', 'Demo · Sin pago', 'تجربة فقط · لا دفع'))
  );
  showModal({
    title: t('Cart', 'Carrito', 'السلة'),
    body,
    actions: [
      { label: t('Clear', 'Vaciar', 'مسح'), action: () => save('cart', []) },
      {
        label: t('Finish demo', 'Finalizar demo', 'إنهاء التجربة'),
        variant: 'primary',
        action: () => {
          if (save('receipts', [...read('receipts'), items]) && save('cart', [])) {
            download('receipt.txt', body.innerText);
          } else {
            return false;
          }
        }
      }
    ]
  });
}
export function bindCatalog(page, actions) {
  actions.catalog = () => {
    location.href = 'e_commerce.html';
  };
  if (page === 'product_detail') {
    all('.related-card').forEach(
      item =>
        (item.onclick = event => {
          event.preventDefault();
          const title = find('.title', item).textContent;
          const price = Number(find('.price', item).textContent.replace('$', ''));
          showModal({
            title: t('Product', 'Producto', 'منتج'),
            body: el('p', '', title + ' · $' + price),
            actions: [
              {
                label: t('Add to cart', 'Añadir al carrito', 'أضف للسلة'),
                closeOnAction: false,
                action: () => cart(title, price)
              }
            ]
          });
        })
    );
    const qty = find('#qty');
    qty.required = true;
    const buy = find('#buy-now');
    const title = buy.textContent.split('—')[0];
    function update() {
      const options = all('.option-value.active');
      const price =
        ({ single: 129, team: 249, enterprise: 499 }[options[0].dataset.val] +
          { '6m': 0, '12m': 49, lifetime: 99 }[options[1].dataset.val]) *
        Number(qty.value);
      buy.textContent = title + ' — $' + price;
      return [
        qty.value + ' × AdminLTE Pro · ' + options.map(node => node.textContent).join(' · '),
        price
      ];
    }
    all('.option-value,.qty-btn').forEach(button =>
      button.addEventListener('click', () => window.queueMicrotask(update))
    );
    qty.oninput = update;
    find('#add-cart').onclick = buy.onclick = () => {
      if (qty.reportValidity()) {
        cart(...update());
      }
    };
    return;
  }
  const grid = find('#products-grid');
  const cards = all('.product-card', grid);
  const select = find('main select');
  const filters = all('main .card-body > .chip');
  const categories = ['Apparel', 'Accessories', 'Electronics', 'Home', 'Footwear'];
  function insert([label, category, value]) {
    const card = cards[0].cloneNode(true);
    find('.name', card).textContent = label;
    find('.category', card).textContent = category;
    find('.price', card).textContent = '$' + value;
    find('.price-old', card)?.remove();
    find('.stars', card).textContent = '';
    find('.product-thumb', card).replaceChildren(el('strong', '', label[0]));
    cards.unshift(card);
  }
  read('catalog').forEach(insert);
  let current = '';
  const active = new Set();
  function render() {
    const price = node => Number(find('.price', node).textContent.slice(1));
    const score = node => Number(find('.stars', node).textContent.match(/\((\d+)\)/)?.[1] || 0);
    const shown = cards.filter(node => {
      const category = find('.category', node).textContent;
      return (!current || current === category) && (!active.has(5) || find('.price-old', node));
    });
    const sort = select.selectedIndex;
    if (sort) {
      shown.sort((a, b) =>
        sort === 3 ? score(b) - score(a) : (price(a) - price(b)) * (sort === 1 ? 1 : -1)
      );
    }
    select.previousElementSibling.textContent =
      shown.length + ' ' + t('results', 'resultados', 'نتائج');
    for (const node of shown) {
      node.onclick = event => {
        event.preventDefault();
        const label = find('.name', node).textContent;
        showModal({
          title: t('Product', 'Producto', 'منتج'),
          body: el('p', '', label + ' · $' + price(node)),
          actions: [
            {
              label: t('Add to cart', 'Añadir al carrito', 'أضف للسلة'),
              closeOnAction: false,
              action: () => cart(label, price(node))
            }
          ]
        });
      };
    }
    grid.replaceChildren(...shown);
    filters.forEach((node, i) => {
      const enabled = i < 4 ? current === categories[i] : active.has(i);
      node.classList.toggle('active', enabled);
      node.classList.toggle('chip-primary', enabled);
      node.classList.remove('chip-yellow');
      node.setAttribute('aria-pressed', String(enabled));
    });
  }
  filters.forEach((node, i) => {
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    find('.chip-close', node)?.remove();
    node.onclick = event => {
      event.stopPropagation();
      if (i < 4) {
        current = current === categories[i] ? '' : categories[i];
      } else if (active.has(i)) {
        active.delete(i);
      } else {
        active.add(i);
      }
      render();
    };
    node.onkeydown = event => {
      if (['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        node.click();
      }
    };
  });
  select.onchange = render;
  actions.categories = () =>
    fields(
      t('Categories', 'Categorías', 'فئات'),
      [[t('Category', 'Categoría', 'فئة'), [t('All', 'Todas', 'الكل'), ...categories]]],
      ([value]) => {
        current = categories.includes(value) ? value : '';
        render();
      }
    );
  actions.product = () =>
    fields(
      t('Add product', 'Añadir producto', 'إضافة منتج'),
      [[name()], [t('Category', 'Categoría', 'فئة'), categories], ['USD', 'number']],
      row => {
        if (!save('catalog', [...read('catalog'), row])) {
          return false;
        }
        insert(row);
        current = '';
        active.clear();
        select.selectedIndex = 0;
        render();
      }
    );
  render();
}
