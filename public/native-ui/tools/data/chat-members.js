import { OWNER_ID } from './workspace-store.js';

// Existing chat URLs, messages and draft keys predate the workspace directory.
const originalThreads = {
  'USR-1042': 'sara', 'USR-1041': 'leo', 'USR-1040': 'mira', 'USR-1039': 'anya',
  'USR-1038': 'paolo', 'USR-1037': 'jess', 'USR-1036': 'rita',
};

export function memberThreadId(memberId) {
  return Object.hasOwn(originalThreads, memberId) ? originalThreads[memberId] : memberId;
}

export function canMessageMember(member) {
  return member?.status === 'active' && member.id !== OWNER_ID;
}

export function chatHref(threadId) {
  return `chat.html?${new URLSearchParams({ thread: threadId })}`;
}
