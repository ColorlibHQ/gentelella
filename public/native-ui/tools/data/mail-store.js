import { recordActivity } from './workflow-activity.js';
import { MAIL_USER, sampleMail } from './mail-fixtures.js';

export { MAIL_USER };
export const MAIL_KEY = 'gentelella-desk-mail-v1:';

const validId = id => typeof id === 'string' && /^[a-z0-9-]{1,120}$/.test(id);
const validDate = date => typeof date === 'string' && Number.isFinite(Date.parse(date));
const validFields = item => item && validId(item.id) && (item.threadId === null || validId(item.threadId)) &&
  typeof item.to === 'string' && typeof item.subject === 'string' && typeof item.body === 'string';
const newestFirst = (a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id);

function key(kind, id) {
  return `${MAIL_KEY}${kind}:${id}`;
}

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

function storageError() {
  return new Error('Your browser could not save mail locally. Check browser storage and try again.');
}

function stored(kind, id) {
  try { return parse(window.localStorage.getItem(key(kind, id))); } catch { throw storageError(); }
}

function write(kind, id, value) {
  try { window.localStorage.setItem(key(kind, id), JSON.stringify(value)); } catch { throw storageError(); }
}

function readRecords() {
  const drafts = [];
  const sent = [];
  const discarded = new Set();
  const read = new Map();
  const starred = new Set();
  const archived = new Set();
  const storage = window.localStorage;
  for (let i = 0; i < storage.length; i++) {
    const name = storage.key(i);
    if (!name?.startsWith(MAIL_KEY)) continue;
    const [kind, id] = name.slice(MAIL_KEY.length).split(':');
    if (!validId(id)) continue;
    const record = parse(storage.getItem(name));
    if (kind === 'read' && (record === true || validId(record))) read.set(id, record);
    if (kind === 'starred' && record === true) starred.add(id);
    if (kind === 'archived' && (record === true || (typeof record === 'string' && record.startsWith('bulk-')))) archived.add(id);
    if (kind === 'discarded' && record === true) discarded.add(id);
    if (!validFields(record) || record.id !== id || !validDate(record.updatedAt)) continue;
    if (kind === 'draft' && Number.isSafeInteger(record.revision) && record.revision > 0) drafts.push(record);
    if (kind === 'sent' && validId(record.threadId)) sent.push(record);
  }
  return { drafts, sent, discarded, read, starred, archived };
}

export function readMail() {
  const threads = sampleMail();
  let records;
  try { records = readRecords(); } catch { return { threads, drafts: [] }; }
  const byId = new Map(threads.map(thread => [thread.id, thread]));
  const finalized = new Set(records.discarded);
  // Build sent-only conversations from their first message, regardless of key iteration order.
  for (const sent of records.sent) {
    finalized.add(sent.id);
    if (sent.threadId === `t-${sent.id}`) {
      const thread = { id: sent.threadId, subject: sent.subject, unread: false, archived: false, labels: [], messages: [] };
      threads.push(thread);
      byId.set(thread.id, thread);
    }
  }
  for (const sent of records.sent.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id))) {
    byId.get(sent.threadId)?.messages.push({
      id: sent.id, fromName: MAIL_USER.name, fromEmail: MAIL_USER.email, to: sent.to,
      body: sent.body, at: sent.updatedAt, outgoing: true,
    });
  }
  for (const thread of threads) {
    const readMarker = records.read.get(thread.id);
    // Marking unread refers to the current message. Sending a later reply
    // naturally reads the conversation, including replies sent from a draft.
    thread.unread = readMarker === undefined ? thread.unread && !thread.messages.some(message => message.outgoing)
      : readMarker === thread.messages.at(-1)?.id;
    thread.starred = records.starred.has(thread.id);
    thread.archived = records.archived.has(thread.id);
  }
  const drafts = records.drafts.filter(draft => !finalized.has(draft.id) && (!draft.threadId || byId.has(draft.threadId)));
  return { threads, drafts };
}

function findThread(state, id) {
  const thread = state.threads.find(item => item.id === id);
  if (!thread) throw new Error('This conversation could not be found.');
  return thread;
}

function replyFields(thread) {
  const latest = thread.messages[thread.messages.length - 1];
  return { to: latest.outgoing ? latest.to : latest.fromEmail, subject: /^re:\s/i.test(thread.subject) ? thread.subject : `Re: ${thread.subject}` };
}

export function prepareDraft({ reply, draft } = {}) {
  const state = readMail();
  if (draft) {
    const saved = state.drafts.find(item => item.id === draft);
    if (!saved) throw new Error('This draft is no longer available. Check Sent or start another message.');
    return saved;
  }
  if (reply) {
    const thread = findThread(state, reply);
    const saved = state.drafts.find(item => item.threadId === reply);
    if (saved) return saved;
    // Tabs opening the same reply start with the same draft ID; a sent/discarded reply gets a fresh successor.
    let index = 1;
    let id = `r-${reply}-${index}`;
    while (stored('sent', id) || stored('discarded', id)) id = `r-${reply}-${++index}`;
    return { id, threadId: reply, ...replyFields(thread), body: '', updatedAt: null, revision: 0 };
  }
  const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16)).join('-');
  return { id: `d-${nonce}`, threadId: null, to: '', subject: '', body: '', updatedAt: null, revision: 0 };
}

function checkDraft(draft) {
  if (!validFields(draft) || !Number.isSafeInteger(draft.revision) || draft.revision < 0) {
    throw new Error('This draft could not be opened.');
  }
  if (stored('sent', draft.id) || stored('discarded', draft.id)) {
    throw new Error('This draft has already been sent or discarded. Open your mailbox to continue.');
  }
  const existing = stored('draft', draft.id);
  if ((existing?.revision ?? 0) !== draft.revision || (existing && existing.threadId !== draft.threadId)) {
    throw new Error('This draft changed in another tab. Copy your edits and reopen the saved draft.');
  }
  if (draft.threadId) return replyFields(findThread(readMail(), draft.threadId));
  return { to: draft.to, subject: draft.subject };
}

export function saveDraft(draft) {
  const fields = checkDraft(draft);
  const saved = { id: draft.id, threadId: draft.threadId, ...fields, body: draft.body,
    revision: draft.revision + 1, updatedAt: new Date().toISOString() };
  write('draft', draft.id, saved);
  return saved;
}

function clearDraftBody(id) {
  // The final record already hides this draft even if cleanup fails or a stale tab writes it again.
  try { window.localStorage.removeItem(key('draft', id)); } catch { /* The final record is authoritative. */ }
}

export function sendDraft(draft) {
  if (!validId(draft?.id)) throw new Error('This draft could not be opened.');
  const sent = stored('sent', draft.id);
  if (sent && validId(sent.threadId)) return sent.threadId;
  const fields = checkDraft(draft);
  const recipients = fields.to.split(',').map(address => address.trim());
  if (!recipients.every(address => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(address))) {
    throw new Error('Enter a valid email address for each recipient.');
  }
  const subject = fields.subject.trim();
  if (!subject) throw new Error('Enter a subject before sending.');
  if (!draft.body.trim()) throw new Error('Write a message before sending.');
  const threadId = draft.threadId || `t-${draft.id}`;
  // A single write records both delivery and finalization. Retrying the same draft returns the existing thread.
  write('sent', draft.id, { id: draft.id, threadId, to: recipients.join(', '), subject, body: draft.body,
    updatedAt: new Date().toISOString() });
  clearDraftBody(draft.id);
  recordActivity('mail', threadId, 'Message sent', subject);
  return threadId;
}

export function discardDraft(draft) {
  checkDraft(draft);
  write('discarded', draft.id, true);
  clearDraftBody(draft.id);
}

export function markRead(id, read = true) {
  const thread = findThread(readMail(), id);
  if (thread.unread === read) write('read', id, read ? true : thread.messages.at(-1).id);
}

export function setStarred(id, starred) {
  findThread(readMail(), id);
  write('starred', id, Boolean(starred));
}

export function setArchived(id, archived) {
  const thread = findThread(readMail(), id);
  if (typeof archived !== 'boolean') throw new Error('Choose a valid archive action.');
  write('archived', id, archived);
  recordActivity('mail', id, archived ? 'Conversation archived' : 'Conversation restored', thread.subject);
}

// A receipt identifies the writes this action owns. Undo leaves any later
// individual move (including one in another tab) intact.
export function archiveSelected(ids, undoToken = null) {
  const token = undoToken || `bulk-${Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')}`;
  const eligible = new Set(listMail(readMail(), undoToken ? 'archive' : 'inbox').map(row => row.id));
  const changed = [];
  let error = '';
  for (const id of new Set(ids)) {
    if (!eligible.has(id)) continue;
    try {
      if (undoToken && stored('archived', id) !== undoToken) continue;
      write('archived', id, undoToken ? false : token);
      changed.push(id);
    } catch (failure) {
      error = failure.message;
      break;
    }
  }
  if (changed.length) {
    for (const thread of readMail().threads.filter(item => changed.includes(item.id))) {
      recordActivity('mail', thread.id, undoToken ? 'Conversation restored' : 'Conversation archived', thread.subject);
    }
  }
  return { token, changed, error };
}

function includesQuery(values, query) {
  return !query || values.some(value => value.toLowerCase().includes(query));
}

export function listMail(state, folder = 'inbox', query = '') {
  query = query.trim().toLowerCase();
  if (folder === 'drafts') {
    return state.drafts.filter(draft => includesQuery([draft.subject, draft.to, draft.body], query))
      .map(draft => ({ id: draft.id, threadId: draft.threadId, subject: draft.subject || '(No subject)',
        name: draft.to || '(No recipient)', preview: draft.body, at: draft.updatedAt, unread: false, labels: [] }))
      .sort(newestFirst);
  }
  const rows = [];
  for (const thread of state.threads) {
    const first = thread.messages[0];
    const messages = folder === 'sent' ? thread.messages.filter(message => message.outgoing) : thread.messages;
    if (!messages.length) continue;
    if (folder === 'archive' && !thread.archived) continue;
    if (folder === 'starred' && !thread.starred) continue;
    if (folder === 'inbox' && (first.outgoing || thread.archived)) continue;
    if (!includesQuery([thread.subject, ...thread.labels], query) && !messages.some(message =>
      includesQuery([message.fromName, message.fromEmail, message.to, message.body], query))) continue;
    const last = messages[messages.length - 1];
    rows.push({ id: thread.id, threadId: thread.id, subject: thread.subject,
      name: folder === 'sent' || first.outgoing ? last.to : first.fromName, preview: last.body, at: last.at,
      unread: folder !== 'sent' && thread.unread, starred: Boolean(thread.starred), labels: thread.labels });
  }
  return rows.sort(newestFirst);
}
