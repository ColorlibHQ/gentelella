import {
  t,
  el,
  link,
  row,
  button,
  card,
  field,
  form,
  muted,
  dialog,
  notice,
  url,
  params
} from './core.js';
import { reveal } from './links.js';
import * as native from './data/dashboard-report.js';
import { getReport, formatMoney, normalizeFilters } from './data/sales-data.js';
import { localAnswer, questions, followUps } from './data/analyst-answers.js';
import { chats, newId, saveChat } from './analyst-history.js';
import { changed, dashboardFilters, snapshot } from './report-context.js';

const title = chat => chat.name || chat.entries[0]?.question.slice(0, 60) || t('New chat');
const emptyChat = source => ({ id: newId(), name: '', draft: '', source, entries: [] });

function currentChat(question) {
  const saved = chats();
  const byId = saved.find(item => item.id === params.get('chat'));
  if (byId) return byId;
  const topic = params.get('topic');
  if (!question && !topic && !params.has('scope') && !params.has('period') && saved.length)
    return saved[0];
  const view = native.report(params.get('scope'), params);
  const source = {
    ...dashboardFilters(view),
    ...normalizeFilters(params),
    topic: topic === 'dashboard' ? 'dashboard' : 'sales'
  };
  const existing = saved.find(item => {
    if (
      !Object.entries(source).every(([key, value]) => key === 'topic' || item.source[key] === value)
    )
      return false;
    if (question) return item.entries.some(entry => entry.id === question);
    // Opening a report must not resume an unrelated follow-up in the same scope.
    if (topic === 'dashboard') {
      const first = item.entries[0]?.answer;
      return first?.native && first.text === view.summary && !changed(view, first);
    }
    const last = item.entries.at(-1)?.answer;
    if (
      topic === 'sales' &&
      last?.filters &&
      Object.entries(normalizeFilters(last.filters)).some(([key, value]) => source[key] !== value)
    )
      return false;
    return item.source.topic === source.topic || !item.source.topic;
  });
  return existing || emptyChat(source);
}

function reportPayload(view, isDashboard) {
  const metrics = isDashboard
    ? view.stats
    : [
        [t('Revenue'), formatMoney(view.revenueCents)],
        [t('Previous period'), formatMoney(view.previousRevenueCents)],
        ...view.channels.map(item => [t(item.label), formatMoney(item.revenueCents)])
      ];
  return {
    type: isDashboard ? 'dashboard' : 'sales',
    title: isDashboard ? native.title() : t('Sales report'),
    filters: isDashboard ? { scope: view.selected } : view.filters,
    summary: isDashboard ? view.summary : view.filters.day || view.start + ' – ' + view.end,
    metrics: metrics.map(([label, value]) => ({ label, value: String(value) })),
    rowCount: view.rows.length
  };
}

// The local demo never calls a model. Only an explicit selection sends a single
// question and a report summary to this dashboard's own backend.
async function requestAnswer(question, view, isDashboard) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(new URL('./api/analyst', location.href), {
      method: 'POST',
      mode: 'same-origin',
      redirect: 'error',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        question,
        locale: document.documentElement.lang,
        report: reportPayload(view, isDashboard)
      })
    });
    if (
      !response.ok ||
      !response.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')
    )
      throw new Error();
    const result = await response.json();
    if (typeof result?.text !== 'string' || !result.text.trim() || result.text.length > 4000)
      throw new Error();
    return result.text.trim();
  } finally {
    clearTimeout(timer);
  }
}

export function analyst({ content, actions }) {
  let requested = params.get('question');
  let chat = currentChat(requested);
  const dashboard = native.report(chat.source.scope, new URLSearchParams(chat.source));
  const data = getReport(chat.source);
  const scopeLabel = dashboard.options.find(([id]) => id === dashboard.selected)?.[1];
  const thread = el('div', 'tool-stack');
  thread.setAttribute('role', 'log');
  const suggestions = row();
  const picker = field('Saved chats', 'conversation', '', []);
  const select = picker.querySelector('select');
  const mode = field('Answer with', 'service', 'local', [
    ['local', 'Local demo'],
    ['server', 'Server analyst']
  ]);
  const service = mode.querySelector('select');
  const status = el('div', 'tool-muted');
  status.setAttribute('role', 'status');
  const serverHint = () => {
    status.textContent = t(
      service.value === 'server'
        ? 'Asking sends your question and report summary to this site’s server.'
        : 'Local demo using sample records.'
    );
  };
  service.addEventListener('change', serverHint);
  serverHint();
  const editor = form(
    [field('Ask a question', 'question', chat.draft, 'text', { maxLength: 320, required: true })],
    'Ask',
    ({ question }) => ask(question, true)
  );
  const input = editor.querySelector('input');
  const rename = button('Rename chat', () => {
    const modal = dialog(
      'Rename chat',
      form(
        [
          field('Chat name', 'name', title(chat), 'text', {
            maxLength: 80,
            required: true,
            pattern: '.*\\S.*'
          })
        ],
        'Save',
        ({ name }) => {
          chat.name = name.trim();
          persist();
          modal.close();
        }
      )
    );
    modal.querySelector('input').select();
  });
  const remove = button('Delete chat', () => {
    const modal = dialog(
      'Delete chat',
      el(
        'div',
        'tool-stack',
        el('strong', '', title(chat)),
        muted('This removes the conversation and its draft.'),
        row(
          button('Cancel', () => modal.close()),
          button(
            'Confirm deletion',
            () => {
              saveChat(chat, true);
              modal.close();
              location.assign(url('analyst'));
            },
            true
          )
        )
      )
    );
  });
  const create = button('New chat', () => {
    if (!chat.entries.length && !chat.name && !chat.draft) return;
    chat = emptyChat(chat.source);
    requested = null;
    input.value = '';
    service.value = 'local';
    serverHint();
    persist();
    draw();
    input.focus();
  });
  const controls = row(picker, rename, remove);
  select.addEventListener('change', () => location.assign(url('analyst', { chat: select.value })));

  function refreshPicker() {
    const others = chats().filter(item => item.id !== chat.id);
    select.replaceChildren(...[chat, ...others].map(item => new Option(title(item), item.id)));
    select.value = chat.id;
    remove.disabled = !chat.entries.length && !chat.draft && !chat.name && !others.length;
  }
  function persist() {
    saveChat(chat);
    refreshPicker();
    const query = { chat: chat.id };
    if (requested) query.question = requested;
    history.replaceState(null, '', url('analyst', query));
  }
  input.addEventListener('input', () => {
    chat.draft = input.value;
    try {
      persist();
    } catch (error) {
      notice(editor, error.message, true);
    }
  });

  function draw() {
    const active = chat.entries.findIndex(entry => entry.id === requested);
    const messages = chat.entries.map(({ question, answer }) => {
      const current = answer.native ? dashboard : getReport(answer.filters || data.filters);
      const filters = answer.native ? dashboardFilters(dashboard) : current.filters;
      const source = url(answer.native ? 'report' : 'sales', {
        ...filters,
        ...(answer.orderId ? { order: answer.orderId } : {}),
        ...(answer.stamp ? { stamp: answer.stamp, language: answer.language } : {})
      });
      const warning = changed(current, answer);
      const label = answer.native
        ? native.title() + ' · ' + scopeLabel
        : (current.filters.day || current.start + ' – ' + current.end) +
          ' · ' +
          t(current.filters.channel === 'all' ? 'All channels' : current.channels[0].label);
      return el(
        'article',
        'tool-msg',
        el('strong', '', question),
        el('p', 'tool-note', answer.text),
        row(
          muted(answer.server ? 'Server analyst' : 'Local demo'),
          muted(label),
          link('View records', source)
        ),
        warning ? muted(warning) : null,
        answer.fallback ? muted('Server unavailable. Answered locally.') : null
      );
    });
    thread.replaceChildren(...messages);
    if (active >= 0) reveal(messages[active]);
    const last = chat.entries.at(-1)?.answer;
    const prompts = last?.filters ? followUps(last.filters) : questions;
    suggestions.replaceChildren(
      ...[native.question(), ...prompts].map(q => button(q, () => ask(t(q), false)))
    );
  }

  let pending = false;
  async function ask(value, submitted) {
    const question = value.trim();
    if (!question || pending) return;
    const previous = chat.entries.at(-1);
    const nativeQuestion = question === native.question() || native.matches(question);
    let answer = nativeQuestion
      ? { text: dashboard.summary, native: true }
      : localAnswer(question, data, previous);
    const remote = service.value === 'server';
    pending = true;
    const locked = [
      create,
      rename,
      remove,
      select,
      service,
      input,
      editor.querySelector('button'),
      ...suggestions.children
    ];
    locked.forEach(node => {
      node.disabled = true;
    });
    try {
      if (remote) {
        status.textContent = t('Asking the server…');
        const useDashboard =
          nativeQuestion || (!answer.hasEvidence && chat.source.topic === 'dashboard');
        const view = useDashboard ? dashboard : getReport(answer.filters || data.filters);
        try {
          const text = await requestAnswer(question, view, useDashboard);
          answer = {
            text,
            server: true,
            ...(useDashboard ? { native: true } : { filters: view.filters })
          };
        } catch {
          answer.fallback = true;
          service.value = 'local';
        }
      }
      const view = answer.native ? dashboard : getReport(answer.filters || data.filters);
      const entry = { id: newId(), question, answer: { ...answer, ...snapshot(view) } };
      requested = null;
      const updated = {
        ...chat,
        draft: submitted ? '' : chat.draft,
        entries: [...chat.entries, entry]
      };
      saveChat(updated);
      chat = updated;
      history.replaceState(null, '', url('analyst', { chat: chat.id }));
      input.value = chat.draft;
      draw();
    } finally {
      pending = false;
      locked.forEach(node => {
        node.disabled = false;
      });
      serverHint();
      refreshPicker();
      input.focus({ preventScroll: true });
      editor.scrollIntoView({ block: 'nearest' });
    }
  }

  if (!chat.entries.length && params.get('topic') === 'dashboard') {
    chat.entries.push({
      id: newId(),
      question: native.question(),
      answer: { text: dashboard.summary, native: true, ...snapshot(dashboard) }
    });
    persist();
  } else {
    refreshPicker();
  }
  draw();
  const sample = dashboard.rows
    .slice(0, 4)
    .map(({ cells }) =>
      el('div', 'tool-item', el('strong', '', cells[0]), el('span', '', cells.at(-1)))
    );
  const sources = card(
    native.title(),
    muted(scopeLabel),
    el('div', '', dashboard.summary),
    el('div', '', ...sample),
    link('View report', url('report', dashboardFilters(dashboard))),
    muted(data.filters.day || data.start + ' – ' + data.end),
    link('Sales report', url('sales', data.filters))
  );
  const conversation = card(
    'Ask about your data',
    controls,
    thread,
    suggestions,
    row(mode),
    status,
    editor
  );
  actions.prepend(create);
  content.append(el('div', 'tool-split tool-conversation', sources, conversation));
}
