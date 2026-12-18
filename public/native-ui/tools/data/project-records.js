export const PROJECT_KEY = 'gentelella-desk-projects-v1:';
export const STAGES = Object.freeze({ todo: 'To do', doing: 'In progress', review: 'In review', done: 'Done' });

const samples = new Map([
  ['project-website', 'Client services'],
  ['project-mobile', 'Client app'],
]);

export function isSampleProject(id) {
  return samples.has(id);
}

export function storedName(id, raw) {
  if (raw && /^project-[a-z0-9-]{1,80}$/.test(id)) {
    try {
      const project = JSON.parse(raw);
      if (project?.id === id && typeof project.name === 'string' && project.name.length <= 80 && project.name.trim()) {
        return project.name;
      }
    } catch { /* Fall back to the original project if its record is damaged. */ }
  }
  return samples.get(id);
}

export function readProjects() {
  const projects = new Map(samples);
  try {
    const storage = window.localStorage;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(PROJECT_KEY)) continue;
      const id = key.slice(PROJECT_KEY.length);
      const name = storedName(id, storage.getItem(key));
      if (name) projects.set(id, name);
    }
  } catch { /* Sample projects are also available without browser storage. */ }
  return Array.from(projects, ([id, name]) => ({ id, name }));
}
