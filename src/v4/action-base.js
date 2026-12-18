import { showToast } from './toast.js';
import { showModal } from './modal.js';
export const t = (en, es, ar) => ({ es, ar })[document.documentElement.lang] || en;
export const find = (selector, root = document) => root.querySelector(selector);
export const all = (selector, root = document) => [...root.querySelectorAll(selector)];
export function el(tag, classes, text) {
  const node = document.createElement(tag);
  node.className = classes;
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }
  return node;
}
export function read(key) {
  try {
    const data = JSON.parse(localStorage.getItem('gentelella.demo.' + key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
export function save(key, rows) {
  try {
    localStorage.setItem('gentelella.demo.' + key, JSON.stringify(rows));
    return true;
  } catch {
    showToast(t('Local storage unavailable', 'Almacenamiento no disponible', 'التخزين غير متاح'), {
      variant: 'error'
    });
    return false;
  }
}
export function fields(title, definitions, commit, confirm = t('Save', 'Guardar', 'حفظ')) {
  const body = el('div', '');
  const controls = definitions.map(([label, kind = 'text', value = '']) => {
    const group = el('label', 'form-group');
    group.style.display = 'block';
    const select = Array.isArray(kind);
    const control = el(
      select ? 'select' : kind === 'textarea' ? 'textarea' : 'input',
      'form-control'
    );
    if (select) {
      kind.forEach(choice => control.append(el('option', '', choice)));
    } else if (kind !== 'textarea') {
      control.type = kind;
    }
    if (kind === 'number') {
      control.min = '0';
      control.step = '0.01';
    }
    if (value !== '') {
      control.value = value;
    }
    control.required = true;
    control.maxLength = 500;
    group.append(el('span', 'form-label', label), control);
    body.append(group);
    return control;
  });
  body.append(
    el(
      'small',
      '',
      t(
        'Demo · Saved on this device only',
        'Demo · Solo en este dispositivo',
        'تجربة · حفظ محلي فقط'
      )
    )
  );
  const submit = () => {
    if (controls.some(control => !control.reportValidity() || !control.value.trim())) {
      return false;
    }
    return commit(controls.map(control => control.value.trim()));
  };
  const { dialog } = showModal({
    title,
    body,
    actions: [
      { label: t('Cancel', 'Cancelar', 'إلغاء') },
      { label: confirm, variant: 'primary', action: submit }
    ]
  });
  body.onkeydown = event => {
    if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
      event.preventDefault();
      find('.modal-footer .btn-primary', dialog).click();
    }
  };
}
export function compose(prefill = {}) {
  try {
    sessionStorage.setItem('gentelella.compose', JSON.stringify(prefill));
  } catch {
    /* Blank compose still works. */
  }
  location.href = 'inbox.html#compose';
}
export function download(name, contents, type = 'text/plain') {
  const link = el('a', '');
  link.href = URL.createObjectURL(new Blob([contents], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
