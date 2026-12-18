import { recordActivity } from './workflow-activity.js';
import { validDay } from './calendar-store.js';
import { sameSource, validSource } from './message-source.js';
import { readProjects, STAGES } from './project-records.js';
import { readWorkspace } from './workspace-store.js';

export const TASK_KEY = 'gentelella-desk-tasks-v1:';

const examples = [
  ['dinner', 'Reconcile client orders', 'USR-1036', '2026-04-25', false],
  ['flight', 'Review account activity', 'USR-1043', '2026-04-27', false],
  ['gym', 'Send estimates', 'USR-1043', '2026-04-25', false],
  ['report', 'Review customer feedback', 'USR-1033', '2026-04-28', false],
  ['foundation', 'Plan the account review', '', '2026-04-26', false],
  ['expenses', 'Publish the weekly report', 'USR-1040', '2026-04-24', true],
];
const seed = new Map(examples.map(([slug, title, assigneeId, dueDate, completed]) => {
  const id = `task-${slug}`;
  return [id, { id, title, assigneeId, dueDate, completed }];
}));

function seedProject(projectId, tasks) {
  const date = day => `2026-12-${String(day).padStart(2, '0')}`;
  for (const [slug, title, stage, priority, member, start, due, notes, milestone = false] of tasks) {
    const id = `task-${slug}`;
    seed.set(id, {
      id, title, projectId, stage, priority, milestone, notes, completed: stage === 'done',
      assigneeId: `USR-${member}`, startDate: date(start), dueDate: date(due),
    });
  }
}

seedProject('project-website', [
  ['navigation', 'Test mobile navigation', 'todo', 'high', 1042, 17, 21, 'Check keyboard focus, touch targets and the menu on narrow screens.'],
  ['redirects', 'Map redirects for the old site', 'todo', 'medium', 1041, 21, 23, 'Match each retired page to its new address and check for broken links.'],
  ['launch', 'Publish the new website', 'todo', 'high', 1043, 28, 28, 'Verify redirects and track the first signups after release.', true],
  ['pricing', 'Build the services page', 'doing', 'high', 1041, 14, 17, 'Connect the annual billing switch and check plan comparison on mobile.'],
  ['illustrations', 'Draw product illustrations', 'doing', 'medium', 1037, 11, 18, 'Prepare separate exports for light and dark backgrounds.'],
  ['stories', 'Write customer stories', 'doing', 'low', 1039, 14, 21, 'Use approved quotes from the customer interviews.'],
  ['homepage', 'Approve homepage design', 'review', 'high', 1040, 15, 15, 'Review the revised layout with the design team.', true],
  ['footer', 'Check footer links', 'review', 'low', 1036, 14, 16, 'Check contact details and legal pages in each language.'],
  ['sitemap', 'Audit the site structure', 'done', 'medium', 1043, 7, 10, 'Identify duplicate pages and gaps in navigation.'],
  ['wireframes', 'Sketch landing page layouts', 'done', 'medium', 1032, 8, 11, 'Explore two directions for the main call to action.'],
]);

seedProject('project-mobile', [
  ['beta', 'Open the beta to testers', 'todo', 'high', 1036, 23, 23, 'Share the beta build with the first cohort.', true],
  ['offline', 'Cache recent activity offline', 'doing', 'high', 1031, 14, 18, 'Show the latest cached activity when the connection drops.'],
  ['onboarding', 'Refine the welcome screen', 'doing', 'medium', 1040, 14, 17, 'Update the first screen for smaller phones.'],
  ['permissions', 'Review notification prompts', 'review', 'medium', 1039, 11, 15, 'Explain when and why the app sends each type of alert.'],
  ['prototype', 'Test the signup prototype', 'done', 'medium', 1037, 8, 10, 'Interview five new users and summarize the findings.'],
]);

function validId(id) {
  return typeof id === 'string' && /^task-[a-z0-9-]{1,80}$/.test(id);
}

function checkFields(task) {
  if (!task || typeof task.title !== 'string' || !task.title.trim() || task.title.length > 160) {
    throw new Error('Enter a task title of 160 characters or fewer.');
  }
  if (!validDay(task.dueDate)) throw new Error('Enter a valid due date.');
  if (typeof task.completed !== 'boolean') throw new Error('Choose a valid completion status.');
  if (typeof task.assigneeId !== 'string' || (task.assigneeId && !/^USR-\d+$/.test(task.assigneeId))) {
    throw new Error('Choose a team member or leave the task unassigned.');
  }
  if (task.notes !== undefined && (typeof task.notes !== 'string' || task.notes.length > 2000)) {
    throw new Error('Use 2,000 characters or fewer for notes.');
  }
  if (task.source !== undefined && !validSource(task.source)) throw new Error('This message is unavailable.');
  if (task.projectId === undefined) return;
  if (typeof task.projectId !== 'string' || !/^project-[a-z0-9-]{1,80}$/.test(task.projectId)) throw new Error('Choose a project.');
  if (!validDay(task.startDate) || task.startDate > task.dueDate) throw new Error('Choose a start date on or before the due date.');
  if (typeof task.stage !== 'string' || !Object.hasOwn(STAGES, task.stage) || task.completed !== (task.stage === 'done')) {
    throw new Error('Choose a project status.');
  }
  if (!['low', 'medium', 'high'].includes(task.priority)) throw new Error('Choose a priority.');
  if (typeof task.milestone !== 'boolean' || (task.milestone && task.startDate !== task.dueDate)) {
    throw new Error('A milestone takes place on its due date.');
  }
}

function storedTask(id, raw) {
  if (raw !== null) {
    try {
      const item = JSON.parse(raw);
      if (item === null) return null;
      checkFields(item);
      if (validId(item.id) && item.id === id) return item;
    } catch { /* One damaged record does not affect the rest of the list. */ }
  }
  return seed.get(id) || null;
}

export function readTasks() {
  const tasks = new Map(seed);
  try {
    const storage = window.localStorage;
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(TASK_KEY)) continue;
      const id = key.slice(TASK_KEY.length);
      const item = storedTask(id, storage.getItem(key));
      if (item) tasks.set(id, item);
      else tasks.delete(id);
    }
  } catch { /* The examples remain available when storage is disabled. */ }
  return [...tasks.values()].map(item => ({ ...item }));
}

export function taskAssigneeName(id, members = readWorkspace().members) {
  if (!id) return 'Unassigned';
  return members.find(member => member.id === id)?.name || 'Former member';
}

function writeTask(original, task) {
  const id = original?.id || task?.id;
  if (!validId(id)) throw new Error('This task is unavailable.');
  const key = TASK_KEY + id;
  let latest;
  try { latest = storedTask(id, window.localStorage.getItem(key)); } catch {
    throw new Error('Unable to access task storage in this browser.');
  }
  if (JSON.stringify(original ?? null) !== JSON.stringify(latest)) {
    throw new Error('This task changed. Reopen it to use the latest version.');
  }
  try {
    // Deleting an example needs a tombstone so it stays deleted after reload.
    if (!task && !seed.has(id)) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(task));
  } catch {
    throw new Error('Unable to save this task in browser storage.');
  }
}

export function deleteTask(original) {
  writeTask(original, null);
  recordActivity('', original.id, 'Task deleted', original.title);
}

export function saveTask(original, fields) {
  const id = original?.id || `task-${Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-')}`;
  const task = { id, title: fields.title, assigneeId: fields.assigneeId, dueDate: fields.dueDate, completed: fields.completed };
  const notes = fields.notes ?? original?.notes;
  if (notes || fields.projectId) task.notes = notes ?? '';
  const source = original?.source ?? fields.source;
  if (source !== undefined) task.source = { kind: source?.kind, threadId: source?.threadId, messageId: source?.messageId };
  if (fields.projectId !== undefined && fields.projectId !== '') {
    if (fields.completed !== undefined && typeof fields.completed !== 'boolean') throw new Error('Choose a valid completion status.');
    // The board moves a task by stage, while the dashboard toggles completion.
    let stage = fields.stage ?? (task.completed ? 'done' : 'todo');
    if (original && fields.stage === original.stage && fields.completed !== original.completed) {
      stage = fields.completed ? 'done' : 'todo';
    }
    task.projectId = fields.projectId;
    task.stage = stage;
    task.completed = stage === 'done';
    task.priority = fields.priority ?? 'medium';
    task.milestone = fields.milestone ?? false;
    task.startDate = task.milestone ? task.dueDate : fields.startDate ?? task.dueDate;
  }
  checkFields(task);
  task.title = task.title.trim();
  if (task.projectId && !readProjects().some(item => item.id === task.projectId)) throw new Error('Choose an available project.');
  if (task.assigneeId && task.assigneeId !== original?.assigneeId &&
      !readWorkspace().members.some(member => member.id === task.assigneeId && member.status === 'active')) {
    throw new Error('Choose an active team member.');
  }
  if (!original && source && readTasks().some(item => sameSource(item.source, source))) {
    throw new Error('A task already exists for this message. Close the editor to open it.');
  }
  writeTask(original, task);
  const action = !original ? 'Task created' : task.completed && !original.completed ? 'Task completed' :
    original.dueDate !== task.dueDate ? 'Task rescheduled' : 'Task updated';
  recordActivity('task', task.id, action, task.title);
  return task;
}
