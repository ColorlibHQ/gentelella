import './tool-labels.js';
import './workflow-labels.js';
import { read, button, dialog, el, heading, link, muted, row, t, url } from './core.js';
import { localLink, recordLink } from './links.js';
import { activity, markActivityRead } from './data/workflow-activity.js';
import { readTasks } from './data/task-store.js';
import { localDate, shiftDay } from './data/calendar-store.js';

function destination(type, id) {
  if (type === 'task' || type === 'event') return recordLink(type, id);
  if (type === 'chat') return localLink(url('chat', { chat:id }));
  if (type === 'mail') return localLink(url('email', { thread:id }));
  if (type === 'project') return localLink(url('projects', { project:id }));
  return '';
}

function entry(href, title, caption, unread) {
  const name = el(href ? 'a' : 'span', '', title);
  if (href) name.href = href;
  const item = el('div', 'tool-item', name, muted(caption));
  item.toggleAttribute('data-unread', Boolean(unread));
  return item;
}

export function openNotifications() {
  const body = el('div', 'tool-stack');
  const modal = dialog('Notifications', body, 'workflow-notifications');
  function paint() {
    const items = activity();
    const unread = items.filter(item => !item.read);
    const date = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle:'medium', timeStyle:'short' });
    const today = localDate(new Date());
    const tomorrow = shiftDay(today, 1);
    const due = readTasks().filter(task => task.projectId && !task.completed && task.dueDate <= tomorrow)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const links = row(link('Team inbox', localLink(url('email'))), link('Team chat', localLink(url('chat'))),
      link('Project calendar', localLink(url('calendar'))));
    const chat = read('last-chat', '');
    if (typeof chat === 'string' && chat) links.append(link('Reopen chat', destination('chat', chat)));
    const mark = button('Mark all as read', () => {
      markActivityRead();
      modal.querySelector('button').focus();
    });
    mark.disabled = !unread.length;
    const count = el('span', 'tool-chip', t('{count} unread', {count:unread.length.toLocaleString(document.documentElement.lang)}));
    count.setAttribute('role','status');
    body.replaceChildren(links, row(heading('Recent activity'), count, mark),
      items.length ? el('div', 'workflow-log', ...items.map(item => entry(destination(item.type, item.id),
        item.type === 'mail' ? t('Team inbox') : item.type === 'chat' ? t('Team chat') : item.title, t(item.action) + ' · ' + date.format(item.at), !item.read))) : muted('No recent activity'));
    if (due.length) {
      body.append(heading('Upcoming deadlines'), el('div', 'workflow-log', ...due.map(task => {
        const status = task.dueDate < today ? 'Overdue' : task.dueDate === today ? 'Due today' : 'Due tomorrow';
        return entry(recordLink('task', task.id), task.title, t(status) + ' · ' + task.dueDate);
      })));
    }
  }
  window.addEventListener('dashboardactivity', paint);
  window.addEventListener('storage', paint);
  modal.addEventListener('close', () => {
    window.removeEventListener('dashboardactivity', paint);
    window.removeEventListener('storage', paint);
    document.querySelector('.legacy-trigger')?.focus({ preventScroll:true });
  }, { once:true });
  paint();
}
