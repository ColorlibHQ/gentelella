import { read, write, ref, url } from './core.js';
import { normalizeFilters } from './data/sales-data.js';

const key = 'analystChats';
export const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
const validEntry = item =>
  typeof item?.question === 'string' && typeof item.answer?.text === 'string';

// Keep old, per-filter conversations discoverable until the first save migrates them.
function legacyChats() {
  const chats = [];
  const prefix = ref('analyst-');
  let keys;
  try {
    keys = Object.keys(localStorage);
  } catch {
    return chats;
  }
  for (const name of keys.filter(name => name.startsWith(prefix))) {
    try {
      const [scope, filters] = JSON.parse(name.slice(prefix.length));
      const log = JSON.parse(localStorage.getItem(name)).filter(validEntry);
      if (typeof scope !== 'string' || !log.length) continue;
      const source = { scope, ...normalizeFilters(filters) };
      chats.push({
        id: 'legacy-' + Object.values(source).join('-'),
        source,
        name: '',
        draft: '',
        entries: log.map((item, index) => ({ ...item, id: item.id || String(index) }))
      });
    } catch {
      /* Skip just this damaged conversation. */
    }
  }
  return chats;
}

export function chats() {
  const saved = read(key, null);
  if (!Array.isArray(saved)) return legacyChats();
  return saved
    .filter(
      chat =>
        typeof chat?.id === 'string' &&
        typeof chat.source?.scope === 'string' &&
        typeof chat.name === 'string' &&
        typeof chat.draft === 'string' &&
        Array.isArray(chat.entries)
    )
    .map(chat => ({ ...chat, entries: chat.entries.filter(validEntry) }));
}

export function saveChat(chat, remove = false) {
  const rest = chats().filter(item => item.id !== chat.id);
  write(key, remove ? rest : [chat, ...rest]);
}

export function appendQuestions(rows) {
  for (const chat of chats()) {
    for (const item of chat.entries) {
      rows.push({
        group: 'AI analyst',
        title: item.question,
        detail: item.answer.text,
        keywords: chat.name,
        href: url('analyst', { chat: chat.id, question: item.id })
      });
    }
  }
}
