import { validDay } from './calendar-store.js';
import { readProjects, STAGES } from './project-records.js';
import { CHANNELS, getReport } from './sales-data.js';
import { readTasks, taskAssigneeName } from './task-store.js';
import { INVITE_ROLES, readWorkspace } from './workspace-store.js';

export class AdapterError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'AdapterError';
    this.status = status;
  }
}

// The same field list validates both sources and limits what reaches a view or export.
const text = value => typeof value === 'string' && value.trim().length > 0;
const schemas = {
  orders: {
    id: text, customer: text, product: text, channel: text, date: validDay,
    amountCents: value => Number.isSafeInteger(value) && value >= 0,
  },
  tasks: {
    id: text, title: text, project: text, assignee: text,
    stage: value => typeof value === 'string' && Object.hasOwn(STAGES, value),
    dueDate: value => value === '' || validDay(value),
  },
  members: {
    id: text, name: text,
    email: value => text(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    department: value => typeof value === 'string',
    role: value => value === 'owner' || INVITE_ROLES.includes(value),
    status: value => ['active', 'pending', 'suspended'].includes(value),
  },
};

function checkRequest(resource, signal) {
  if (signal?.aborted) throw new DOMException('Request canceled.', 'AbortError');
  if (typeof resource !== 'string' || !Object.hasOwn(schemas, resource)) {
    throw new AdapterError('Choose orders, tasks or members.');
  }
}

function records(resource, items) {
  if (!Array.isArray(items)) throw new AdapterError('Expected a JSON object with an items array.');
  const fields = Object.entries(schemas[resource]);
  const ids = new Set();
  return items.map((item, index) => {
    const row = {};
    for (const [field, valid] of fields) {
      if (!valid(item?.[field])) throw new AdapterError(`Invalid ${field} in ${resource} row ${index + 1}.`);
      row[field] = item[field];
    }
    if (ids.has(row.id)) throw new AdapterError(`Duplicate id in ${resource} row ${index + 1}.`);
    ids.add(row.id);
    return row;
  });
}

function workspaceItems(resource) {
  if (resource === 'orders') {
    const labels = new Map(CHANNELS.map(channel => [channel.key, channel.label]));
    return getReport().rows.map(order => ({ ...order, channel: labels.get(order.channel) }));
  }
  const { members } = readWorkspace();
  if (resource === 'members') return members;
  const projects = new Map(readProjects().map(project => [project.id, project.name]));
  return readTasks().map(task => ({
    id: task.id, title: task.title,
    project: projects.get(task.projectId) || 'Personal tasks',
    assignee: taskAssigneeName(task.assigneeId, members),
    stage: task.projectId ? task.stage : task.completed ? 'done' : 'todo',
    dueDate: task.dueDate,
  }));
}

export function createWorkspaceAdapter() {
  return {
    async list(resource, { signal } = {}) {
      checkRequest(resource, signal);
      return records(resource, workspaceItems(resource));
    },
  };
}

function endpoint(baseUrl, resource) {
  let url;
  try {
    url = new URL(baseUrl, window.location.href);
  } catch {
    throw new AdapterError('Enter a valid API directory.');
  }
  if (typeof baseUrl !== 'string' || !baseUrl.trim() || /[?#]/.test(baseUrl) ||
      !['http:', 'https:'].includes(url.protocol) || url.origin !== window.location.origin || url.username || url.password) {
    throw new AdapterError('Use a same-origin API directory without credentials, a query or a fragment.');
  }
  url.pathname = `${url.pathname.replace(/\/$/, '')}/${resource}.json`;
  return url.href;
}

async function requestItems(fetchImpl, url, signal) {
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET', headers: { Accept: 'application/json' }, mode: 'same-origin', redirect: 'error', signal,
    });
  } catch {
    throw new AdapterError('Could not reach the API. Check the URL and your connection.');
  }
  if (response.redirected) throw new AdapterError('The API must return JSON without a redirect.');
  if (!response.ok) {
    const message = [401, 403].includes(response.status)
      ? 'You do not have permission to view these records.'
      : `The API returned HTTP ${response.status}.`;
    throw new AdapterError(message, response.status);
  }
  try {
    const data = await response.json();
    return data?.items;
  } catch {
    throw new AdapterError('The API response is not valid JSON.');
  }
}

export function createHttpAdapter({ baseUrl = './api/', fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  return {
    async list(resource, { signal } = {}) {
      checkRequest(resource, signal);
      const url = endpoint(baseUrl, resource);
      const controller = new AbortController();
      const cancel = () => controller.abort();
      // Cover body parsing and custom transports that ignore AbortSignal too.
      const stopped = new Promise((resolve, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(signal?.aborted ? new DOMException('Request canceled.', 'AbortError')
            : new AdapterError('The API request timed out. Try again.'));
        }, { once: true });
      });
      signal?.addEventListener('abort', cancel, { once: true });
      const timer = setTimeout(cancel, timeoutMs);
      try {
        const items = await Promise.race([requestItems(fetchImpl, url, controller.signal), stopped]);
        return records(resource, items);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }
    },
  };
}
