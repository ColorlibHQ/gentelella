import { recordActivity } from './workflow-activity.js';
import { isSampleProject, PROJECT_KEY, readProjects, storedName } from './project-records.js';
import { readTasks } from './task-store.js';

export { isSampleProject, PROJECT_KEY, readProjects, STAGES } from './project-records.js';

function currentKey(id, original) {
  const key = PROJECT_KEY + id;
  let latest;
  try { latest = storedName(id, window.localStorage.getItem(key)); } catch {
    throw new Error('Unable to access project storage in this browser.');
  }
  if ((original && !latest) || latest !== original?.name) {
    throw new Error('This project changed. Reopen it to use the latest version.');
  }
  return key;
}

export function saveProject(original, { name }) {
  if (typeof name !== 'string' || !name.trim() || name.length > 80) {
    throw new Error('Enter a project name of 80 characters or fewer.');
  }
  name = name.trim();
  const id = original?.id || `project-${Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-')}`;
  const key = currentKey(id, original);
  if (readProjects().some(item => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Choose a different name. A project with this name already exists.');
  }
  const project = { id, name };
  try { window.localStorage.setItem(key, JSON.stringify(project)); } catch {
    throw new Error('Unable to save this project in browser storage.');
  }
  recordActivity('project', id, 'Project saved', name);
  return project;
}

export function deleteProject(original) {
  if (!original?.id || isSampleProject(original.id)) throw new Error('Sample projects cannot be deleted.');
  const key = currentKey(original.id, original);
  if (readTasks().some(task => task.projectId === original.id)) {
    throw new Error('Move or delete all tasks before deleting this project.');
  }
  try { window.localStorage.removeItem(key); } catch {
    throw new Error('Unable to delete this project from browser storage.');
  }
}
