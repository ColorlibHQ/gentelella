import { url, destinations } from './core.js';
import { validSource } from './data/message-source.js';

export const dashboard = new URL(window.dashboardFlows.home);
const root = new URL('.', dashboard);
// Pin and record links are scoped to this template, including on nested pages.
export function localLink(path) {
  if (!path || typeof path !== 'string') return '';
  try {
    const target = new URL(path, root);
    if (target.origin !== root.origin || target.username || target.password ||
      target.protocol !== root.protocol || !target.pathname.startsWith(root.pathname) ||
      !target.pathname.endsWith('.html')) return '';
    return target.href;
  } catch { return ''; }
}
export function recordLink(type, id) {
  const page = type === 'event' ? 'calendar' : 'projects';
  return localLink(url(page, { [type]: id }));
}
export function fallback(kind) {
  const target = destinations[kind === 'mail' ? 'email' : 'chat'];
  return !target || target.startsWith('index.html?tool=');
}
export function messageLink(source) {
  if (!validSource(source)) return '';
  const { kind, threadId, messageId } = source;
  if (threadId.startsWith('team:')) {
    const id = threadId.slice(5);
    return localLink(kind === 'mail' ? url('email',{ thread:id, message:messageId }) :
      url('chat',{ chat:id, message:messageId }));
  }
  if (!fallback(kind)) return localLink(window.dashboardMessageHref?.(source));
  return localLink(kind === 'mail'
    ? url('email',{ thread:threadId, message:messageId })
    : url('chat',{ chat:threadId, message:messageId }));
}
export function reveal(node) {
  if (!node) return;
  node.classList.add('flow-highlight');
  node.tabIndex = -1;
  requestAnimationFrame(() => {
    if (!node.isConnected) return;
    node.focus({ preventScroll:true });
    node.scrollIntoView({ block:'center', inline:'nearest' });
  });
}
