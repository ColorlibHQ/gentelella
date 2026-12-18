import { page, params, url, link } from './core.js';
import { registered } from './registered.js';
import { resourceCard } from './builder-blocks.js';

export function render({ content, actions }) {
  const options = registered[page] || Object.fromEntries(params);
  const resource = ['tasks', 'orders', 'members'].includes(options.resource)
    ? options.resource
    : 'orders';
  const source = options.source === 'http' ? 'http' : 'local';
  actions.prepend(
    link('API adapters', url('api-adapters')),
    link('Build a page', url('templates', { component: resource, source }), true)
  );
  content.append(resourceCard(resource, source));
}
