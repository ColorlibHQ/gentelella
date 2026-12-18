export const SESSION_KEY = 'gentelella-desk-demo-session-v1';
const thirtyDays = 30 * 24 * 60 * 60 * 1000;

export function invalidProfileField(account) {
  if (typeof account?.name !== 'string' || !account.name.trim() || account.name.length > 80) return 'name';
  if (typeof account.email !== 'string' || account.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email)) return 'email';
  if (typeof account.workspace !== 'string' || account.workspace.length > 48 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(account.workspace)) return 'workspace';
  return null;
}

function readSession(area, remembered) {
  try {
    const storage = window[area];
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    let record;
    try { record = JSON.parse(raw); } catch { /* Discard an unreadable session below. */ }
    const validExpiry = remembered
      ? Number.isSafeInteger(record?.expiresAt) && record.expiresAt > Date.now()
      : record?.expiresAt === null;
    if (validExpiry && !invalidProfileField(record)) {
      const { name, email, workspace } = record;
      return { name, email, workspace };
    }
    storage.removeItem(SESSION_KEY);
  } catch { /* The public dashboard also works when storage is unavailable. */ }
  return null;
}

export function getSession() {
  return readSession('sessionStorage', false) || readSession('localStorage', true);
}

export function startSession(account, remember = false) {
  if (invalidProfileField(account)) throw new Error('This demo account could not be opened.');
  const { name, email, workspace } = account;
  const record = { name, email, workspace, expiresAt: remember ? Date.now() + thirtyDays : null };
  try {
    const target = remember ? window.localStorage : window.sessionStorage;
    const other = remember ? window.sessionStorage : window.localStorage;
    const previous = target.getItem(SESSION_KEY);
    target.setItem(SESSION_KEY, JSON.stringify(record));
    try {
      other.removeItem(SESSION_KEY);
    } catch (error) {
      // The old session is still active; undo this session-mode switch.
      if (previous === null) target.removeItem(SESSION_KEY);
      else target.setItem(SESSION_KEY, previous);
      throw error;
    }
  } catch {
    throw new Error('Your browser could not save the demo session. Check browser storage and try again.');
  }
}

export function endSession() {
  let failed = false;
  for (const area of ['sessionStorage', 'localStorage']) {
    try { window[area].removeItem(SESSION_KEY); } catch { failed = true; }
  }
  if (failed) throw new Error('Your browser could not end the demo session. Check browser storage and try again.');
}
