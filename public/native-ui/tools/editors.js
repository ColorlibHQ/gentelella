import './tool-labels.js';
import { t, el, link, row, grid, button, field, form, dialog } from './core.js';
import { saveTask, deleteTask } from './data/task-store.js';
import { readProjects, STAGES } from './data/project-store.js';
import { readWorkspace } from './data/workspace-store.js';
import { localDate, writeEvent, shiftDay, CATEGORIES } from './data/calendar-store.js';
import { messageLink } from './links.js';

function editor(title, fields, save, remove, source, after, style) {
  const panel = form(fields, 'Save', values => {
    const item = save(values);
    modal.close();
    after(item);
  });
  const modal = dialog(title, panel, style);
  const controls = row();
  if (source) {
    const path = messageLink(source);
    if (path) {
      const back = link(
        source.kind === 'mail' ? 'View original email' : 'View original chat',
        path
      );
      back.classList.add('flow-back');
      controls.append(back);
    }
  }
  if (remove) {
    const discard = button('Delete', () => {
      const confirm = button('Confirm deletion', () => {
        remove();
        modal.close();
        after(null);
      });
      discard.replaceWith(confirm);
      confirm.focus();
    });
    controls.append(discard);
  }
  if (controls.childElementCount) modal.append(controls);
  const input = panel.querySelector('input[name=title]');
  input.focus({ preventScroll: true });
  if (!remove) input.select();
  return modal;
}

export function editTask(task, after, defaults = {}) {
  const projects = readProjects();
  const people = readWorkspace().members.filter(
    person => person.status === 'active' || task?.assigneeId === person.id
  );
  const due = task?.dueDate || localDate(new Date());
  const start = field('Start date', 'startDate', task?.startDate || due, 'date', {
    required: true
  });
  const deadline = field('Due date', 'due', due, 'date', { required: true });
  const kind = field('Type', 'kind', task?.milestone ? 'milestone' : 'task', [
    ['task', 'Task'],
    ['milestone', 'Milestone']
  ]);
  const first = start.querySelector('input');
  const last = deadline.querySelector('input');
  function sync() {
    first.disabled = kind.querySelector('select').value === 'milestone';
    if (first.disabled || (!task && !first.dataset.edited)) first.value = last.value;
    first.max = last.value;
  }
  first.addEventListener('input', () => {
    first.dataset.edited = 'true';
  });
  last.addEventListener('input', sync);
  kind.addEventListener('change', sync);
  sync();
  const fields = [
    field('Task', 'title', task?.title || defaults.title || '', 'text', {
      required: true,
      maxLength: 160
    }),
    field(
      'Project',
      'projectId',
      task?.projectId || defaults.projectId || projects[0].id,
      projects.map(project => [project.id, project.name])
    ),
    grid(
      field('Status', 'stage', task?.stage || defaults.stage || 'todo', Object.entries(STAGES)),
      kind
    ),
    grid(start, deadline),
    grid(
      field('Priority', 'priority', task?.priority || 'medium', ['low', 'medium', 'high']),
      field('Assignee', 'assigneeId', task?.assigneeId || '', [
        ['', 'Unassigned'],
        ...people.map(member => [member.id, member.name])
      ])
    ),
    field('Notes', 'notes', task?.notes || '', 'textarea', { maxLength: 2000, rows: 2 })
  ];
  const title = task ? 'Edit task' : defaults.source ? 'Create task' : 'Add task';
  return editor(
    title,
    fields,
    values => {
      return saveTask(task, {
        ...values,
        title: values.title.trim(),
        completed: values.stage === 'done',
        dueDate: values.due,
        startDate: values.startDate || values.due,
        milestone: values.kind === 'milestone',
        source: defaults.source
      });
    },
    task && (() => deleteTask(task)),
    task?.source,
    after,
    'task-editor'
  );
}

export function editEvent(item, after, defaults = {}) {
  const day = item?.start.slice(0, 10) || localDate(new Date());
  const fields = [
    field('Event', 'title', item?.title || defaults.title || '', 'text', {
      required: true,
      maxLength: 160
    }),
    field('Date', 'day', day, 'date', { required: true }),
    grid(
      field('Start time', 'start', item?.start.slice(11) || '', 'time'),
      field('End time', 'end', item?.end.slice(11) || '', 'time')
    ),
    el('small', 'tool-muted', t('Leave times blank for an all-day event.')),
    field('Category', 'category', item?.category || 'work', Object.entries(CATEGORIES))
  ];
  const title = item ? 'Edit event' : defaults.source ? 'Schedule event' : 'New event';
  return editor(
    title,
    fields,
    values => {
      const allDay = !values.start && !values.end;
      if (!allDay && (!values.start || !values.end))
        throw new Error(t('Choose a start and end time.'));
      const span =
        item && allDay === item.allDay
          ? Math.round((Date.parse(item.end.slice(0, 10)) - Date.parse(day)) / 86400000)
          : Number(allDay);
      const start = values.day + (allDay ? '' : 'T' + values.start);
      const end = shiftDay(values.day, span) + (allDay ? '' : 'T' + values.end);
      if (end <= start) throw new Error(t('The event must end after it starts.'));
      const event = {
        ...item,
        id: item?.id || 'event-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
        title: values.title.trim(),
        category: values.category,
        allDay,
        start,
        end
      };
      if (defaults.source) event.source = defaults.source;
      writeEvent(item, event);
      return event;
    },
    item && (() => writeEvent(item, null)),
    item?.source,
    after,
    'event-editor'
  );
}
