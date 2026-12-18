// Native, local-only demo actions. Explicit command keys survive translated labels.
import { showToast } from './toast.js';
import { showModal } from './modal.js';
import { bindDirectory, bindProfile, bindCatalog } from './records.js';
import { el, t, all, find, read, save, fields, compose, download } from './action-base.js';
function report(table) {
  const lines = [...table.rows].map(row =>
    Array.from(
      row.cells,
      cell =>
        '"' +
        cell.innerText
          .trim()
          .replace(/\s+/g, ' ')
          .replace(/^[=+@-]/, "'$&")
          .replace(/"/g, '""') +
        '"'
    ).join(',')
  );
  download('report.csv', lines.join('\r\n'), 'text/csv;charset=utf-8');
}

function viewCard(card) {
  const body = el('div', '');
  const part = find('.card-body', card).cloneNode(true);
  const rows = all('tbody tr', part);
  const actions = [];
  if (rows.length) {
    const search = el('input', 'form-control');
    search.type = 'search';
    search.placeholder = t('Filter', 'Filtrar', 'تصفية');
    search.setAttribute('aria-label', search.placeholder);
    const original = rows[0].parentElement;
    search.oninput = () =>
      original.replaceChildren(
        ...rows.filter(row =>
          row.textContent.toLowerCase().includes(search.value.toLowerCase().trim())
        )
      );
    body.append(search);
    actions.push({ label: 'CSV', action: () => report(find('table', part)) });
  }
  body.append(part);
  showModal({ title: find('.card-title', card).textContent, body, size: 'lg', actions });
}
function dashboards(page, actions) {
  if (!/^index[234]$/.test(page)) {
    return;
  }
  for (const link of all('.card-header a[href="#"]')) {
    link.onclick = event => {
      event.preventDefault();
      viewCard(link.closest('.card'));
    };
  }
  if (page === 'index2') {
    const samples = [
      ['10,003', '36.5%', '534', '3:38'],
      ['42,871', '38.4%', '2,315', '3:42'],
      ['128,613', '37.1%', '6,945', '3:55']
    ];
    all('[name=rng]').forEach(
      (input, i) =>
        (input.onchange = () => {
          all('.stat-value').forEach((node, j) => {
            if (samples[i][j]) {
              node.textContent = samples[i][j];
            }
          });
          all('.stat-subtext').forEach(
            node => (node.textContent = node.textContent.replace(/\d+/, [7, 30, 90][i]))
          );
          all('.chart-tab')[i]?.click();
        })
    );
  }
  if (page === 'index3') {
    const box = find('.row.col-4 .card');
    const label = find('.card-subtitle', box);
    const amount = find('.card-body > div', box);
    const original = amount.textContent;
    const periods = ['Q1 2026', 'Q2 2026', 'Q3 2026', 'Q4 2026'];
    const button = find('[data-command=quarter]');
    const extra = el('div', 'card-body');
    box.append(extra);
    const quarter = () => read('quarter')[0] || periods[0];
    function update() {
      button.textContent = quarter();
      const deals = read('deals').filter(deal => deal[3] === quarter());
      const i = periods.indexOf(quarter());
      const total =
        Number(original.replace(/\D/g, '')) +
        i * 28000 +
        deals.reduce((sum, row) => sum + Number(row[1]), 0);
      amount.textContent = '$' + total.toLocaleString('en-US');
      label.textContent =
        42 + i + deals.length + ' ' + t('active deals', 'operaciones activas', 'صفقات نشطة');
      extra.hidden = !deals.length;
      extra.replaceChildren(
        ...deals.map(([name, value, stage]) => el('div', '', name + ' · $' + value + ' · ' + stage))
      );
    }
    actions.quarter = () =>
      fields(
        t('Quarter', 'Trimestre', 'الربع'),
        [[t('Period', 'Período', 'الفترة'), periods, quarter()]],
        values => {
          if (!save('quarter', values)) {
            return false;
          }
          update();
        }
      );
    actions.deal = () =>
      fields(
        t('New deal', 'Nueva operación', 'صفقة جديدة'),
        [
          [t('Deal name', 'Nombre', 'الاسم')],
          ['USD', 'number'],
          [t('Stage', 'Fase', 'المرحلة'), ['Lead', 'Qualified', 'Proposal', 'Negotiation']]
        ],
        values => {
          if (!save('deals', [[...values, quarter()], ...read('deals')])) {
            return false;
          }
          update();
        }
      );
    update();
  }
  if (page === 'index4') {
    const timeline = find('.timeline');
    const services = all('main table.table')[1];
    actions.status = () => viewCard(services.closest('.card'));
    actions.runbook = () =>
      showModal({
        title: t('Runbook', 'Procedimiento', 'دليل التشغيل'),
        body: el(
          'p',
          '',
          t(
            'Review service status. Start a drill, record the affected service, then resolve the simulated incident in the timeline.',
            'Revisa el estado, inicia un simulacro y resuélvelo en la cronología.',
            'راجع الحالة ثم ابدأ تمرينًا وحل الحادث في السجل.'
          )
        )
      });
    function render() {
      all('[data-drill]', timeline).forEach(item => item.remove());
      read('drills').forEach(([service, resolved], index) => {
        const card = el('div', 'timeline-item ' + (resolved ? 'is-green' : 'is-yellow'));
        card.dataset.drill = '';
        card.append(el('div', 'ti-title', t('Drill', 'Simulacro', 'تمرين') + ' · ' + service));
        if (resolved) {
          card.append(el('div', 'ti-desc', t('Resolved', 'Resuelto', 'تم الحل')));
        } else {
          const finish = el('button', 'btn btn-outline btn-sm', t('Resolve', 'Resolver', 'حل'));
          finish.onclick = () => {
            const entries = read('drills');
            entries[index][1] = true;
            if (save('drills', entries)) {
              render();
            }
          };
          card.append(finish);
        }
        timeline.prepend(card);
      });
    }
    actions.drill = () =>
      fields(
        t('Incident drill', 'Simulacro', 'تمرين'),
        [
          [
            t('Service', 'Servicio', 'الخدمة'),
            all('tbody tr', services).map(row => row.cells[0].textContent)
          ]
        ],
        ([name]) => {
          if (!save('drills', [...read('drills'), [name, false]])) {
            return false;
          }
          render();
          timeline.scrollIntoView({ block: 'center' });
        }
      );
    render();
  }
}
function customers(actions) {
  const table = find('table[data-export=customers]');
  const template = table.tBodies[0].rows[0].cloneNode(true);
  function insert(row) {
    const clone = template.cloneNode(true);
    find('.cell-avatar', clone).textContent = row[0][0];
    find('.cell-strong', clone).textContent = row[0];
    clone.cells[2].textContent = row[1];
    find('.chip', clone).textContent = row[2];
    clone.cells[5].textContent = '$' + row[3];
    clone.cells[6].textContent = row[4];
    table.tBodies[0].prepend(clone);
  }
  read('customers').forEach(insert);
  actions.customer = () =>
    fields(
      t('Add customer', 'Añadir cliente', 'إضافة عميل'),
      [
        [t('Name', 'Nombre', 'الاسم')],
        [t('Company', 'Empresa', 'الشركة')],
        [t('Plan', 'Plan', 'الخطة'), ['Pro', 'Starter', 'Business']],
        ['MRR (USD)', 'number']
      ],
      values => {
        if (
          !save('customers', [...read('customers'), [...values, new Date().toLocaleDateString()]])
        ) {
          return false;
        }
        location.reload();
      }
    );
}
export function initPageActions() {
  const page = location.pathname
    .split('/')
    .pop()
    .replace(/\.html$/, '');
  const actions = {
    print: () => window.print(),
    export: () => {
      const existing = find('[data-export-btn]');
      if (existing) {
        existing.click();
        return;
      }
      const table = find('main table');
      if (table) {
        report(table);
      }
    },
    refresh: () => location.reload(),
    share: async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        showToast(t('Link copied', 'Enlace copiado', 'تم النسخ'));
      } catch {
        const input = el('input', 'form-control');
        input.value = location.href;
        input.readOnly = true;
        input.onfocus = () => input.select();
        showModal({ title: t('Share', 'Compartir', 'مشاركة'), body: input });
      }
    },
    png: async () => {
      const { getInstanceByDom } = await import('echarts/core');
      const plots = all('main [data-chart]')
        .map(node => getInstanceByDom(node)?.renderToCanvas())
        .filter(Boolean);
      if (!plots.length) {
        return;
      }
      const canvas = el('canvas', '');
      canvas.width = Math.max(...plots.map(p => p.width));
      canvas.height = plots.reduce((sum, p) => sum + p.height, 0);
      let y = 0;
      for (const plot of plots) {
        canvas.getContext('2d').drawImage(plot, 0, y);
        y += plot.height;
      }
      canvas.toBlob(blob => download('charts.png', blob, 'image/png'));
    },
    compose: () => compose(),
    event: () => {
      location.href = 'calendar.html';
    },
    pricing: () => {
      location.href = 'pricing_tables.html';
    },
    users: () => {
      location.href = 'user_management.html';
    },
    upload: () => {
      location.href = 'form_upload.html';
    }
  };
  if (page === 'tables') {
    customers(actions);
  }
  dashboards(page, actions);
  if (page === 'order_detail') {
    const button = find('[data-command=fulfill]');
    const label = button.textContent;
    function refresh() {
      const done = !!read('fulfilled')[0];
      button.textContent = done
        ? t('Fulfilled · Undo', 'Completado · Deshacer', 'تم التنفيذ · تراجع')
        : label;
      button.setAttribute('aria-pressed', String(done));
    }
    actions.fulfill = () => {
      if (save('fulfilled', [!read('fulfilled')[0]])) {
        refresh();
      }
    };
    actions.invoice = () =>
      compose({
        subject: 'Invoice #7841',
        to: find('a[href^="mailto:"]').textContent,
        body: find('main table').innerText
      });
    refresh();
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-command]');
    const command = trigger?.dataset.command;
    if (
      !event.defaultPrevented &&
      command &&
      Object.hasOwn(actions, command) &&
      !trigger.hasAttribute('onclick')
    ) {
      event.preventDefault();
      actions[command](trigger);
    }
  });
  const setup = () => {
    if (['contacts', 'projects', 'project_detail'].includes(page)) {
      bindDirectory(page, actions);
    }
    if (['profile', 'settings'].includes(page)) {
      bindProfile(page, actions);
    }
    if (['e_commerce', 'product_detail'].includes(page)) {
      bindCatalog(page, actions);
    }
  };
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }
}
