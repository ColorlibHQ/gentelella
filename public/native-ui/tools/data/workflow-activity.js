import adapter from '../host.js';

const key = adapter.slug + '-desk-activity-v1';
const valid = item => item && typeof item.action === 'string' && typeof item.title === 'string' &&
  typeof item.id === 'string' && typeof item.type === 'string' && Number.isFinite(item.at) && Math.abs(item.at) <= 8640000000000000;

export function activity() {
  try {
    const items = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(items)) return items.filter(valid).slice(0, 40);
  } catch { /* History is optional when storage is disabled. */ }
  return [];
}

function store(items) {
  localStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('dashboardactivity'));
}

export function recordActivity(type, id, action, title) {
  // A full history store must never turn a completed task or send into a failed action.
  // Only keep the conversation reference. Never duplicate subjects or message bodies.
  if (type === 'mail' || type === 'chat') title = '';
  try {
    const item = { type, id, action, title:title.slice(0, 160), at:Date.now(), read:false };
    store([item, ...activity()].slice(0, 40));
  } catch { /* The original record has already been saved. */ }
}

export function markActivityRead() {
  store(activity().map(item => ({ ...item, read:true })));
}
