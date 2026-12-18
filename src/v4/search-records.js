import { read, t } from './action-base.js';
import { useApiMode } from './data-adapter.js';
import { readMessages } from './mail-data.js';
import { chatRecords } from './chat-data.js';
import { projects } from './project-data.js';

const samples = [
  ['7841', 'John Doe', 'AdminLTE Pro', 245, 'Paid'],
  ['7840', 'Anna Smith', 'Gentelella Theme', 89, 'Processing'],
  ['7839', 'Robert Jones', 'Dashboard Pack', 490, 'Paid'],
  ['7838', 'Emily Wang', 'ArchitectUI', 125, 'Pending'],
  ['7837', 'Mark Kim', 'Bootstrap Bundle', 67, 'Cancelled']
].map(([id, customer, product, amount, status]) => ({ id, customer, product, amount, status }));

function orderRows() {
  let rows = samples;
  try {
    const saved = JSON.parse(localStorage.getItem('gentelella.dashboard.v1'));
    if (Array.isArray(saved?.rows)) {
      rows = saved.rows.filter(row => row && /^\d+$/.test(row.id));
    }
  } catch {
    /* The example rows also work when browser storage is disabled. */
  }
  return rows.map(({ id, customer, product, amount, status }) => ({
    group: t('Orders', 'Pedidos', 'الطلبات'),
    title: '#' + id + ' · ' + customer,
    detail: [product, status, '$' + amount].join(' · '),
    href: 'index.html?order=' + id
  }));
}

function matching(rows, query = '') {
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = normalize(query).trim().split(/\s+/);
  return rows.filter(row => {
    const text = normalize([row.group, row.title, row.detail, row.keywords].join(' '));
    return terms.every(term => text.includes(term));
  });
}

export function records(query) {
  if (useApiMode()) {
    return [];
  }
  const rows = orderRows();
  const href = window.dashboardMessageHref;
  for (const msg of readMessages()) {
    if (msg.trashed || msg.folder === 'drafts' || msg.folder === 'trash') {
      continue;
    }
    rows.push({
      group: t('Mail', 'Correo', 'البريد'),
      title: msg.subject,
      detail: [msg.to || msg.from, msg.preview].join(' · ').slice(0, 240),
      keywords: [msg.from, msg.fromEmail, msg.body].join(' '),
      href: href({ kind: 'mail', messageId: msg.id })
    });
  }
  for (const { id, name, messages } of chatRecords()) {
    messages.forEach((item, index) =>
      rows.push({
        group: t('Chat', 'Chat', 'الدردشة'),
        title: name + ' · ' + item.text.slice(0, 80),
        detail: item.time,
        keywords: item.text,
        href: href({ kind: 'chat', threadId: id, messageId: index })
      })
    );
  }
  const group = t('Projects', 'Proyectos', 'المشاريع');
  projects.forEach(([title, client, status, , desc], i) =>
    rows.push({
      group,
      title,
      detail: client + ' · ' + status,
      keywords: desc,
      href: 'projects.html?project=' + i
    })
  );
  read('projects').forEach((item, i) => {
    if (Array.isArray(item)) {
      rows.push({
        group,
        title: item[0],
        detail: item[1],
        keywords: item[2],
        href: 'project_detail.html?local=' + i
      });
    }
  });
  return matching(rows, query);
}
