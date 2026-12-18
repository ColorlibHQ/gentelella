// Read committed records only. Never index the content of forms or unsent drafts.
import { t, url } from './core.js';
import { fallback, messageLink } from './links.js';
import { readTasks, taskAssigneeName } from './data/task-store.js';
import { readProjects } from './data/project-records.js';
import { readEvents } from './data/calendar-store.js';
import { readWorkspace } from './data/workspace-store.js';
import { readBilling, money } from './data/billing-store.js';
import { getReport, formatMoney } from './data/sales-data.js';

import { appendQuestions } from './analyst-history.js';

export async function records() {
  const rows = [];
  const people = readWorkspace().members;
  for (const member of people)
    rows.push({
      group: 'Members',
      title: member.name,
      detail: member.email,
      keywords: [member.id, member.role, member.department].join(' '),
      href: url('team', { member: member.id })
    });
  const projects = readProjects();
  for (const project of projects)
    rows.push({
      group: 'Projects',
      title: project.name,
      href: url('projects', { project: project.id })
    });
  for (const task of readTasks()) {
    if (!task.projectId) continue;
    const project = projects.find(p => p.id === task.projectId);
    rows.push({
      group: 'Tasks',
      title: task.title,
      detail: [project?.name, t(taskAssigneeName(task.assigneeId, people)), task.dueDate].join(
        ' · '
      ),
      keywords: [task.id, task.notes].join(' '),
      href: url('projects', { task: task.id })
    });
  }
  for (const event of readEvents())
    rows.push({
      group: 'Events',
      title: event.title,
      detail: event.start.replace('T', ' '),
      keywords: event.category,
      href: url('calendar', { event: event.id })
    });
  for (const invoice of readBilling().invoices)
    rows.push({
      group: 'Invoices',
      title: invoice.id,
      detail: invoice.date + ' · ' + money(invoice.amountCents),
      href: url('billing', { invoice: invoice.id })
    });
  for (const period of ['week', 'prior']) {
    for (const item of getReport({ period }).rows)
      rows.push({
        group: 'Sales orders',
        title: item.id + ' · ' + item.customer,
        detail: item.product + ' · ' + formatMoney(item.amountCents),
        keywords: item.channel,
        href: url('sales', { period, order: item.id })
      });
  }
  if (fallback('mail')) {
    const { readMail } = await import('./data/mail-store.js');
    for (const thread of readMail().threads) {
      for (const message of thread.messages)
        rows.push({
          group: 'Mail',
          title: thread.subject,
          detail: message.fromName + ' · ' + message.body,
          keywords: [message.fromEmail, message.to].join(' '),
          href: messageLink({ kind: 'mail', threadId: thread.id, messageId: message.id })
        });
    }
  }
  if (fallback('chat')) {
    const { readChats } = await import('./data/chat-store.js');
    for (const thread of readChats()) {
      for (const message of thread.messages)
        rows.push({
          group: 'Chat',
          title: thread.name,
          detail: message.body,
          href: messageLink({ kind: 'chat', threadId: thread.id, messageId: message.id })
        });
    }
  }
  appendQuestions(rows);
  return rows;
}
