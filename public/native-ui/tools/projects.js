import './workflow-labels.js';
import { calendarFile, reschedule } from './data/workflow-calendar.js';
import {
  t,
  el,
  link,
  row,
  grid,
  button,
  card,
  field,
  form,
  muted,
  dialog,
  url,
  target,
  params,
  page,
  csv,
  adapter,
  download,
  notice
} from './core.js';
import { readTasks, taskAssigneeName, saveTask } from './data/task-store.js';
import { readProjects, saveProject, STAGES } from './data/project-store.js';
import { readEvents } from './data/calendar-store.js';
import { editTask, editEvent } from './editors.js';

import { readWorkspace } from './data/workspace-store.js';

function timeline(tasks, edit, milestones) {
  const title = milestones ? 'Milestones' : 'Timeline';
  if (!tasks.length) return card(title, muted('No results'));
  const day = value => Date.parse(value) / 86400000;
  tasks.sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.dueDate.localeCompare(b.dueDate)
  );
  const first = day(tasks[0].startDate);
  const last = Math.max(...tasks.map(task => day(task.dueDate)));
  const span = last - first + 1;
  const format = new Intl.DateTimeFormat(document.documentElement.lang, {
    dateStyle: 'medium',
    timeZone: 'UTC'
  });
  const label = value => format.format(value * 86400000);
  const axis = el('div', 'tool-item', muted(label(first)), muted(label(last)));
  return card(
    title,
    axis,
    ...tasks.map(task => {
      const start = day(task.startDate);
      const end = day(task.dueDate);
      const bar = el('span', task.milestone ? 'plan-marker' : 'plan-span');
      bar.style.insetInlineStart = (100 * (start - first)) / span + '%';
      bar.style.width = (100 * (end - start + 1)) / span + '%';
      const range = start === end ? label(end) : label(start) + ' – ' + label(end);
      const info = row(
        el('span', 'tool-chip', t(STAGES[task.stage])),
        muted(taskAssigneeName(task.assigneeId)),
        range
      );
      const open = button(task.title, () => edit(task));
      open.textContent = task.title;
      if (task.milestone) info.prepend(el('strong', '', t('Milestone')));
      return el(
        'div',
        'plan-row',
        el('div', 'tool-item', open, info),
        el('div', 'plan-track', bar)
      );
    })
  );
}

function board({ actions, content, render }) {
  const projects = readProjects();
  const tasks = readTasks();
  const requested = tasks.find(item => item.id === params.get('task'));
  const current =
    projects.find(item => item.id === (requested?.projectId || params.get('project'))) ||
    projects[0];
  const rows = tasks.filter(task => task.projectId === current.id);
  const projectsMenu = field(
    'Project',
    'project',
    current.id,
    projects.map(project => [project.id, project.name])
  );
  projectsMenu.addEventListener('change', event =>
    location.assign(url('projects', { project: event.target.value }))
  );
  function project(original) {
    const title = original ? 'Edit project' : 'New project';
    const modal = dialog(
      title,
      form(
        [field('Name', 'name', original?.name, 'text', { maxLength: 80, required: true })],
        'Save',
        data => {
          const item = saveProject(original, data);
          modal.close();
          location.assign(url('projects', { project: item.id }));
        }
      )
    );
  }
  function edit(task = null, stage = 'todo') {
    const modal = editTask(
      task,
      saved => {
        if (saved && saved.projectId !== current.id)
          location.assign(url('projects', { project: saved.projectId }));
        else render();
      },
      { projectId: current.id, stage }
    );
    modal.addEventListener('close', () => {
      if (!requested) return;
      params.delete('task');
      params.set('project', current.id);
      history.replaceState(null, '', '?' + params);
    });
  }
  actions.prepend(
    button('New project', () => project(null)),
    button('Add task', () => edit(), true)
  );
  const search = field('Search', 'query', params.get('q') || '', 'search', { maxLength: 120 });
  const people = readWorkspace().members;
  const assignees = [...new Set(rows.map(task => task.assigneeId).filter(Boolean))];
  const owner = field('Assignee', 'assignee', params.get('assignee') || 'all', [
    ['all', 'Everyone'],
    ['none', 'Unassigned'],
    ...assignees.map(id => [id, taskAssigneeName(id, people)])
  ]);
  const filter = owner.querySelector('select');
  if (filter.selectedIndex < 0) filter.value = 'all';
  const display = field('View', 'display', params.get('view') || 'board', [
    ['board', 'Board'],
    ['timeline', 'Timeline'],
    ['milestones', 'Milestones']
  ]);
  const mode = display.querySelector('select');
  if (mode.selectedIndex < 0) mode.value = 'board';
  const query = search.querySelector('input');
  const board = el('div', 'tool-board');
  const matches = () =>
    rows.filter(
      task =>
        (mode.value !== 'milestones' || task.milestone) &&
        (filter.value === 'all' || (task.assigneeId || 'none') === filter.value) &&
        task.title.toLowerCase().includes(query.value.toLowerCase())
    );
  let dragging;
  function move(task, stage) {
    if (!task || task.stage === stage) return;
    try {
      const updated = saveTask(task, { ...task, stage });
      rows[rows.indexOf(task)] = updated;
      draw();
      notice(content, t('Moved to {stage}', { stage: t(STAGES[stage]) }));
    } catch (error) {
      draw();
      notice(content, error.message, true);
    }
    board.querySelector('[data-task="' + task.id + '"] select')?.focus();
  }
  function taskCard(task) {
    const open = button(task.title, () => edit(task));
    open.textContent = task.title;
    const select = field('Move to', 'move', task.stage, Object.entries(STAGES)).querySelector(
      'select'
    );
    select.setAttribute('aria-label', t('Move to') + ' · ' + task.title);
    select.addEventListener('change', () => move(task, select.value));
    select.addEventListener('keydown', event => {
      if (event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const next = select.selectedIndex + (event.key === 'ArrowUp' ? -1 : 1);
      if (select.options[next]) move(task, select.options[next].value);
    });
    const label =
      (task.milestone ? '◆ ' + t('Milestone') + ' · ' : '') +
      task.dueDate +
      ' · ' +
      taskAssigneeName(task.assigneeId, people);
    const item = el('div', 'tool-stack', open, muted(label), select);
    item.dataset.task = task.id;
    item.draggable = true;
    item.addEventListener('dragstart', event => {
      dragging = task;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', task.id);
    });
    item.addEventListener('dragend', () => {
      dragging = null;
      board.querySelectorAll('.drop-target').forEach(node => node.classList.remove('drop-target'));
    });
    return item;
  }
  function column(stage, title, group) {
    const lane = card(
      '',
      el('div', 'tool-item', el('strong', '', t(title)), String(group.length)),
      ...group.map(taskCard),
      button('+ ' + t('Add task'), () => edit(null, stage))
    );
    lane.dataset.stage = stage;
    lane.addEventListener('dragover', event => {
      if (!dragging || dragging.stage === stage) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      lane.classList.add('drop-target');
    });
    lane.addEventListener('dragleave', event => {
      if (!lane.contains(event.relatedTarget)) lane.classList.remove('drop-target');
    });
    lane.addEventListener('drop', event => {
      if (!dragging) return;
      event.preventDefault();
      move(dragging, stage);
      dragging = null;
    });
    return lane;
  }
  function draw(event) {
    if (event) {
      params.set('project', current.id);
      for (const [k, v] of [
        ['q', query.value],
        ['assignee', filter.value === 'all' ? '' : filter.value],
        ['view', mode.value]
      ]) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      history.replaceState(null, '', '?' + params);
    }
    const visible = matches();
    board.className = mode.value === 'board' ? 'tool-board' : 'tool-stack';
    if (mode.value !== 'board') {
      board.replaceChildren(timeline(visible, edit, mode.value === 'milestones'));
      return;
    }
    board.replaceChildren(
      ...Object.entries(STAGES).map(([stage, title]) => {
        const group = visible.filter(task => task.stage === stage);
        return column(stage, title, group);
      })
    );
  }
  owner.addEventListener('change', draw);
  display.addEventListener('change', draw);
  search.addEventListener('input', draw);
  draw();
  const download = button('Export CSV', () =>
    csv('tasks', [
      ['Task', 'Status', 'Priority', 'Start date', 'Due date', 'Milestone', 'Assignee'],
      ...matches().map(task => [
        task.title,
        task.stage,
        task.priority,
        task.startDate,
        task.dueDate,
        task.milestone,
        taskAssigneeName(task.assigneeId, people)
      ])
    ])
  );
  content.append(
    card(
      '',
      row(projectsMenu, search, owner, display),
      row(
        button('Edit project', () => project(current)),
        download,
        link('Calendar', url('calendar', { project: current.id }))
      )
    ),
    board
  );
  if (requested) {
    params.delete('task');
    edit(requested);
  }
}

function calendar({ actions, content, render }) {
  const events = readEvents();
  const projects = readProjects();
  const active = projects.find(project => project.id === params.get('project'));
  const scope = active ? { project: active.id } : {};
  const selector = field('Project', 'project', active?.id || '', [
    ['', 'All projects'],
    ...projects.map(project => [project.id, project.name])
  ]);
  selector.addEventListener('change', event => {
    location.assign(url('calendar', event.target.value ? { project: event.target.value } : {}));
  });
  const tasks = readTasks()
    .filter(task => task.projectId && !task.completed && (!active || task.projectId === active.id))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  function edit(item = null) {
    return editEvent(item, render);
  }
  function move(task) {
    const modal = dialog(
      'Reschedule task',
      form(
        [
          el('strong', '', task.title),
          field('Due date', 'due', task.dueDate, 'date', { required: true })
        ],
        'Save',
        ({ due }) => {
          saveTask(task, reschedule(task, due));
          modal.close();
          render();
        }
      )
    );
  }
  const exportFile = button('Export ICS', () => {
    download(
      (active?.id || 'calendar') + '.ics',
      calendarFile(adapter.slug, active ? [] : events, tasks),
      'text/calendar;charset=utf-8'
    );
  });
  actions.prepend(
    button('New event', () => edit(), true),
    link('Projects', url('projects', scope))
  );
  if (target('calendar') !== url('calendar')) actions.append(link('Calendar', target('calendar')));
  const requested = events.find(item => item.id === params.get('event'));
  if (requested) {
    params.delete('event');
    const modal = edit(requested);
    modal.addEventListener('close', () => history.replaceState(null, '', url('calendar', scope)), {
      once: true
    });
  }
  content.append(
    grid(
      card(
        'Upcoming tasks',
        row(selector, exportFile),
        ...tasks.map(task => {
          const item = el(
            'div',
            'tool-item',
            muted(task.dueDate),
            link(task.title, url('projects', { task: task.id })),
            button('Reschedule', () => move(task))
          );
          item.dataset.task = task.id;
          return item;
        }),
        tasks.length ? null : muted('No results')
      ),
      card(
        'Events',
        ...events.map(item =>
          el(
            'div',
            'tool-item',
            muted(item.start.replace('T', ' ')),
            button(item.title, () => edit(item))
          )
        )
      )
    )
  );
}
export function render(ctx) {
  return page === 'projects' ? board(ctx) : calendar(ctx);
}
