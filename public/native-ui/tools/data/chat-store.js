import { recordActivity } from './workflow-activity.js';
import { readWorkspace, OWNER_ID } from './workspace-store.js';
import { canMessageMember, memberThreadId } from './chat-members.js';

export const CHAT_KEY = 'gentelella-desk-chat-v1:';

function message(day, time, body, outgoing = false) {
  const id = `sample-202604${day}${time.replace(':', '')}`;
  return { id, at: `2026-04-${day}T${time}:00Z`, body, outgoing };
}

const conversations = [
  { id: 'sara', name: 'Sara Kim', color: 2, group: 'Product design', messages: [
    message(24, '15:42', 'Hey John — got a minute to look at the Q2 launch deck?'),
    message(24, '15:45', 'Sure, send it over.', true),
    message(24, '15:46', 'Sent in email. The pricing section needs your call before Thursday.'),
    message(25, '09:14', 'Morning! Did you get a chance to review the deck?'),
    message(25, '09:32', 'Just finishing it now. Can we A/B test the “Team” plan name?', true),
    message(25, '09:38', 'Definitely. I’ll put the variants together this afternoon. Want to sync briefly?'),
    message(25, '09:41', 'Yes — drop a 15-minute slot on my calendar.', true),
    { ...message(25, '10:21', 'Calendar invite · Pricing sync\nApril 25, 14:00–14:15 · Zoom'), calendarEvent: 'pricing-sync' },
  ] },
  { id: 'leo', name: 'Leo Reyes', color: 3, group: 'Engineering', messages: [
    message(25, '10:18', 'Pushed the dependency upgrade — all green ✅'),
  ] },
  { id: 'mira', name: 'Mira Doe', color: 4, group: 'Operations', messages: [
    message(25, '09:42', 'Sounds good — let’s sync at 2pm.'),
  ] },
  { id: 'anya', name: 'Anya Trent', color: 1, group: 'Brand design', messages: [
    message(24, '15:00', 'I’ll review the brand workshop notes tonight.', true),
  ] },
  { id: 'paolo', name: 'Paolo Vega', color: 5, group: 'Events', messages: [
    message(24, '09:30', 'Lisbon venue is confirmed for May 22.'),
  ] },
  { id: 'rita', name: 'Rita Gomez', color: 6, group: 'Partnerships', messages: [
    message(22, '08:16', 'Coffee Tuesday morning?'),
  ] },
  { id: 'jess', name: 'Jess Choi', color: 2, group: 'Marketing', messages: [
    message(21, '12:02', 'Newsletter draft v3 is ready for your eyes.'),
  ] },
  { id: 'finance', name: 'Finance Bot', color: 3, group: 'Finance', messages: [
    message(21, '08:00', 'March card statement is available.'),
  ] },
];

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

function draftKey(id) {
  return `${CHAT_KEY}${id}:draft`;
}

function messageKey(id, draftId) {
  return `${CHAT_KEY}${id}:message:${draftId}`;
}

function storedDraft(id) {
  const draft = parse(localStorage.getItem(draftKey(id)));
  if (!draft || typeof draft.body !== 'string' || typeof draft.id !== 'string') return null;
  return localStorage.getItem(messageKey(id, draft.id)) ? null : draft;
}

export function readChats(openId) {
  const threads = conversations.map(thread => ({
    ...thread,
    writable: thread.id === 'finance',
    messages: [...thread.messages],
    draft: null,
  }));
  const byId = new Map(threads.map(thread => [thread.id, thread]));
  for (const member of readWorkspace().members) {
    if (member.id === OWNER_ID) continue;
    const id = memberThreadId(member.id);
    let thread = byId.get(id);
    if (!thread) {
      thread = { id, color: Number(member.id.slice(4)) % 6 + 1, messages: [], draft: null };
      byId.set(id, thread);
      threads.push(thread);
    }
    thread.name = member.name;
    thread.group = member.department;
    thread.writable = canMessageMember(member);
  }
  for (const thread of threads) {
    thread.initials = thread.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('');
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(CHAT_KEY)) continue;
      const [id, kind, messageId] = key.slice(CHAT_KEY.length).split(':');
      const thread = byId.get(id);
      if (!thread || kind !== 'message') continue;
      const saved = parse(localStorage.getItem(key));
      if (saved && saved.id === messageId && typeof saved.body === 'string' &&
        typeof saved.at === 'string' && Number.isFinite(Date.parse(saved.at))) {
        thread.messages.push({ id: messageId, body: saved.body, at: saved.at, outgoing: true });
      }
    }
    for (const thread of threads) thread.draft = storedDraft(thread.id);
  } catch { /* Sample conversations remain readable when browser storage is unavailable. */ }
  for (const thread of threads) thread.messages.sort((a, b) => a.at.localeCompare(b.at));
  return threads.filter(thread => thread.messages.length || thread.draft || (thread.writable && thread.id === openId))
    .sort((a, b) => (b.messages.at(-1)?.at || '').localeCompare(a.messages.at(-1)?.at || '') ||
      a.name.localeCompare(b.name));
}

function assertCurrent(id, expected) {
  if (id !== 'finance' && !readWorkspace().members.some(member => memberThreadId(member.id) === id && canMessageMember(member))) {
    throw new Error('Messaging is unavailable for this member.');
  }
  const actual = storedDraft(id);
  if (actual?.id !== expected?.id || actual?.body !== expected?.body) {
    throw new Error('This draft changed in another tab. Copy your text, then reopen the page.');
  }
}

export function saveChatDraft(id, previous, body) {
  assertCurrent(id, previous);
  if (!body) {
    localStorage.removeItem(draftKey(id));
    return null;
  }
  const draft = { id: previous?.id || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'), body };
  localStorage.setItem(draftKey(id), JSON.stringify(draft));
  return draft;
}

export function sendChatDraft(id, draft) {
  if (!draft?.body.trim()) return;
  const key = messageKey(id, draft.id);
  if (localStorage.getItem(key)) return;
  assertCurrent(id, draft);
  // One durable write records the message and marks its draft as consumed.
  // Distinct sends use separate keys so one conversation cannot overwrite another.
  localStorage.setItem(key, JSON.stringify({ ...draft, body: draft.body.trim(), at: new Date().toISOString() }));
  recordActivity('chat', id, 'Message sent', draft.body.trim());
}
