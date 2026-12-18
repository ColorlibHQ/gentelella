import { fallback } from './links.js';
import './workflow-labels.js';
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
  notice,
  url,
  params,
  page,
  write
} from './core.js';
import {
  readMail,
  prepareDraft,
  saveDraft,
  sendDraft,
  discardDraft,
  listMail,
  setStarred,
  setArchived,
  markRead,
  archiveSelected
} from './data/mail-store.js';
import { readChats, saveChatDraft, sendChatDraft } from './data/chat-store.js';

const folderUrl = (folder = 'inbox') => url('email', { folder });
function bubble(name, message, kind, thread) {
  const holder = el('div');
  holder.dataset.flowMessage = JSON.stringify({
    kind,
    threadId: fallback(kind) ? thread.id : 'team:' + thread.id,
    messageId: message.id,
    title: thread.subject || message.body,
    highlight: params.get('message') === message.id
  });
  return el(
    'article',
    'tool-msg' + (message.outgoing ? ' mine' : ''),
    el('strong', '', message.outgoing ? t('Me') : name),
    el('p', 'tool-note', message.body),
    muted(message.at?.slice(0, 16).replace('T', ' ')),
    holder
  );
}

function compose({ actions, content }) {
  let draft = prepareDraft({ reply: params.get('reply'), draft: params.get('draft') });
  const reply = Boolean(draft.threadId);
  const editor = form(
    [
      field('To', 'to', draft.to, 'email', { required: true, multiple: true, readOnly: reply }),
      field('Subject', 'subject', draft.subject, 'text', { required: true, readOnly: reply }),
      field('Message', 'body', draft.body, 'textarea', { required: true, rows: 8 })
    ],
    'Send',
    values => {
      sendDraft({ ...draft, ...values });
      location.assign(folderUrl('sent'));
    }
  );
  const save = () => {
    draft = saveDraft({ ...draft, ...Object.fromEntries(new FormData(editor)) });
    if (params.get('draft') !== draft.id) {
      params.set('draft', draft.id);
      params.delete('reply');
      history.replaceState(history.state, '', '?' + params);
    }
    notice(editor, 'Draft saved');
  };
  editor.addEventListener('input', () => {
    try {
      save();
    } catch (error) {
      notice(editor, error.message, true);
    }
  });
  editor.append(
    row(
      button('Save draft', () => {
        save();
        location.assign(folderUrl('drafts'));
      }),
      button('Discard', () => {
        if (draft.revision) discardDraft(draft);
        location.assign(folderUrl());
      })
    )
  );
  actions.prepend(link('Inbox', folderUrl()), link('Drafts', folderUrl('drafts')));
  content.append(
    card(reply ? 'Reply' : 'New message', muted('Local demo using sample records.'), editor)
  );
}

function inbox({ actions, content, render }) {
  const folder = params.get('folder') || 'inbox';
  const state = readMail();
  const item = state.threads.find(thread => thread.id === params.get('thread'));
  const folders = {
    inbox: 'Inbox',
    drafts: 'Drafts',
    sent: 'Sent',
    starred: 'Starred',
    archive: 'Archive'
  };
  const menu = row(
    ...Object.entries(folders).map(([id, title]) => link(title, folderUrl(id), id === folder))
  );
  actions.prepend(link('Compose', url('compose'), true));
  content.append(menu);
  if (item) {
    if (item.unread) markRead(item.id);
    content.append(
      card(
        item.subject,
        ...item.messages.map(message => bubble(message.fromName, message, 'mail', item)),
        row(
          link('Reply', url('compose', { reply: item.id }), true),
          button(item.starred ? 'Unstar' : 'Star', () => {
            setStarred(item.id, !item.starred);
            render();
          }),
          button('Mark unread', () => {
            markRead(item.id, false);
            location.assign(folderUrl(folder));
          }),
          button(item.archived ? 'Restore' : 'Archive', () => {
            setArchived(item.id, !item.archived);
            location.assign(folderUrl());
          })
        )
      )
    );
    return;
  }
  const list = el('div', 'tool-stack');
  const search = field('Search', 'q', '', 'search');
  const selectable = folder === 'inbox';
  const actionsRow = row();
  const result = row();
  result.setAttribute('role', 'status');
  const chosen = new Set();
  function checkbox(title, visible = true) {
    const input = el('input');
    input.type = 'checkbox';
    input.setAttribute('aria-label', t(title));
    return el('label', 'mail-check', input, visible ? t(title) : null);
  }
  const unread = checkbox('Unread only');
  const master = checkbox('Select all');
  const all = master.querySelector('input');
  const archive = button('Archive selected', () => move([...chosen]));
  function move(ids, token) {
    const receipt = archiveSelected(ids, token);
    filter();
    result.replaceChildren(
      t(token ? 'Restored {count} conversations' : 'Archived {count} conversations', {
        count: receipt.changed.length
      })
    );
    if (!token && receipt.changed.length) {
      const undo = button('Undo', () => move(receipt.changed, receipt.token));
      result.append(undo);
      undo.focus();
    } else all.focus();
    if (receipt.error) notice(result, receipt.error, true);
  }
  function update() {
    const count = list.querySelectorAll('input').length;
    all.disabled = !count;
    all.checked = count > 0 && chosen.size === count;
    all.indeterminate = chosen.size > 0 && !all.checked;
    archive.disabled = !chosen.size;
  }
  all.addEventListener('change', () => {
    chosen.clear();
    for (const control of list.querySelectorAll('input')) {
      control.checked = all.checked;
      if (all.checked) chosen.add(control.value);
    }
    update();
  });
  function filter() {
    chosen.clear();
    const rows = listMail(readMail(), folder, search.querySelector('input').value).filter(
      entry => !unread.querySelector('input').checked || entry.unread
    );
    list.replaceChildren(
      ...rows.map(entry => {
        const draft = folder === 'drafts';
        const open = el('a', '', entry.subject);
        open.href = draft
          ? url('compose', { draft: entry.id })
          : url('email', { folder, thread: entry.id });
        const line = el(
          'div',
          'tool-item',
          el('strong', '', entry.unread ? '• ' : '', open),
          muted(entry.name),
          muted(entry.at?.slice(0, 10))
        );
        if (selectable) {
          const label = checkbox(t('Select conversation') + ' ' + entry.subject, false);
          const box = label.querySelector('input');
          box.value = entry.id;
          box.addEventListener('change', () => {
            if (box.checked) chosen.add(entry.id);
            else chosen.delete(entry.id);
            update();
          });
          line.prepend(label);
        }
        return line;
      })
    );
    if (!rows.length) list.append(muted('No messages'));
    update();
  }
  if (selectable) actionsRow.append(unread, master, archive);
  search.addEventListener('input', filter);
  unread.addEventListener('change', filter);
  filter();
  content.append(card(folders[folder], search, ...(selectable ? [actionsRow, result] : []), list));
}
function chat({ content }) {
  const threads = readChats(params.get('chat'));
  const current = threads.find(item => item.id === params.get('chat')) || threads[0];
  const select = field(
    'Chat',
    'chat',
    current.id,
    threads.map(item => [item.id, item.name])
  );
  select.addEventListener('change', event =>
    location.assign(url('chat', { chat: event.target.value }))
  );
  const remember = () => {
    try {
      write('last-chat', current.id);
    } catch {
      /* The conversation remains readable. */
    }
  };
  remember();
  let draft = current.draft;
  const editor = form(
    [field('Message', 'message', draft?.body || '', 'text', { required: true })],
    'Send',
    ({ message }) => {
      if (!message.trim()) throw new Error(t('Write a message before sending.'));
      draft = saveChatDraft(current.id, draft, message);
      sendChatDraft(current.id, draft);
      location.assign(url('chat', { chat: current.id }));
    }
  );
  editor.addEventListener('input', event => {
    try {
      draft = saveChatDraft(current.id, draft, event.target.value);
      if (params.get('chat') !== current.id) {
        params.set('chat', current.id);
        history.replaceState(history.state, '', '?' + params);
      }
      notice(editor, draft ? 'Draft saved' : '');
    } catch (error) {
      notice(editor, error.message, true);
    }
  });
  const position = current.messages.findIndex(entry => entry.id === params.get('message'));
  const visible =
    position < 0
      ? current.messages.slice(-12)
      : current.messages.slice(Math.max(0, position - 6), position + 7);
  content.append(
    card(
      '',
      select,
      ...visible.map(message => bubble(current.name, message, 'chat', current)),
      current.writable ? editor : muted('Read only')
    )
  );
}
export function render(ctx) {
  return { compose, email: inbox, chat }[page](ctx);
}
