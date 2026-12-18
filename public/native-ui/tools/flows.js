import './workflow-labels.js';
import { t, el, link, row, card, button, muted, url } from './core.js';
import { readTasks, TASK_KEY } from './data/task-store.js';
import { readEvents, CALENDAR_KEY } from './data/calendar-store.js';
import { sameSource, validSource } from './data/message-source.js';
import { localLink, recordLink, reveal } from './links.js';

const rendered = new WeakMap();
const language = () => document.documentElement.lang;
function actions(holder, tasks, events) {
  let message;
  try {
    message = JSON.parse(holder.dataset.flowMessage);
  } catch {
    return;
  }
  if (!validSource(message)) return;
  const { kind, threadId, messageId } = message;
  const source = { kind, threadId, messageId };
  const task = tasks.find(item => sameSource(item.source, source));
  const event = events.find(item => sameSource(item.source, source));
  const state = JSON.stringify([source, task?.id, event?.id, language(), message.title]);
  if (state === rendered.get(holder) && holder.childElementCount) return;
  const title = String(message.title || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  const control = (type, item, create, open) => {
    const node = item
      ? link(open, recordLink(type, item.id))
      : button(create, async () => {
          const { editTask, editEvent } = await import('./editors.js');
          const edit = type === 'task' ? editTask : editEvent;
          edit(
            null,
            () => {
              mount();
              holder.querySelector('.flow-' + type)?.focus({ preventScroll: true });
            },
            { title, source }
          );
        });
    node.classList.add('flow-' + type);
    return node;
  };
  holder.setAttribute('translate', 'no');
  holder.classList.add('flow-actions');
  if (!rendered.has(holder)) holder.addEventListener('click', e => e.stopPropagation());
  holder.replaceChildren(
    control('task', task, 'Create task', 'Open task'),
    control('event', event, 'Schedule event', 'Open event')
  );
  rendered.set(holder, state);
  if (message.highlight) reveal(holder.parentElement);
}

function changed(key) {
  try {
    return Boolean(localStorage.getItem(key));
  } catch {
    return false;
  }
}

function agenda(host, tasks, events) {
  const board = host.hasAttribute('data-flow-board');
  const items = [
    ...tasks
      .filter(
        task =>
          task.projectId &&
          (task.source || task.id.startsWith('task-native-') || changed(TASK_KEY + task.id))
      )
      .map(task => ({
        date: task.dueDate,
        type: 'task',
        label: task.completed ? 'Done' : 'Task',
        id: task.id,
        title: task.title
      })),
    ...(!board
      ? events
          .filter(event => event.source || changed(CALENDAR_KEY + event.id))
          .map(event => ({
            date: event.start.replace('T', ' '),
            type: 'event',
            label: 'Event',
            id: event.id,
            title: event.title
          }))
      : [])
  ].sort((a, b) => a.date.localeCompare(b.date));
  const state = JSON.stringify([items, language()]);
  if (rendered.get(host) === state) return;
  rendered.set(host, state);
  host.hidden = !items.length;
  host.classList.add('native-tools', 'flow-agenda');
  host.setAttribute('translate', 'no');
  host.replaceChildren();
  if (!items.length) return;
  const entries = items.map(({ date, type, id, title, label }) => {
    const a = el('a', '', title);
    a.href = recordLink(type, id);
    return el('div', 'tool-item', a, muted(t(label) + ' · ' + date));
  });
  const links = row(link('Projects', localLink(url('projects'))));
  if (!board) links.append(link('All events', localLink(url('calendar'))));
  host.append(card(board ? 'Project tasks' : 'Project calendar', ...entries, links));
}

export function mount() {
  const tasks = readTasks();
  const events = readEvents();
  for (const host of document.querySelectorAll('[data-flow-message]')) actions(host, tasks, events);
  for (const host of document.querySelectorAll('[data-flow-agenda],[data-flow-board]'))
    agenda(host, tasks, events);
}
window.addEventListener('pageshow', event => {
  if (event.persisted) mount();
});
window.addEventListener('storage', mount);
window.addEventListener('dashboardactivity', mount);
window.addEventListener('legacychange', mount);
