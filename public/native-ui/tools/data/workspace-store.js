export const OWNER_ID = 'USR-1043';
export const INVITE_ROLES = Object.freeze(['admin', 'editor', 'viewer']);

const storageKey = 'gentelella-desk-workspace-v1';
const memberStatuses = ['active', 'pending', 'suspended'];
const currentUser = 'John Doe';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const subscribers = new Set();

function seedWorkspace() {
  const members = [
    [1043, currentUser, 'john@gentelella.example', 'Operations', 'owner', 'active', '22T10:00'],
    [1042, 'Sara Kim', 'sara.kim@northwind.com', 'Engineering', 'admin', 'active', '22T09:42'],
    [1041, 'Leo Reyes', 'leo@gentelella.example', 'Engineering', 'admin', 'active', '22T08:18'],
    [1040, 'Mira Doe', 'mira.doe@northwind.com', 'Design', 'editor', 'active', '21T17:32'],
    [1039, 'Anya Trent', 'anya@studio.io', 'Marketing', 'editor', 'active', '21T14:08'],
    [1038, 'Paolo Vega', 'p.vega@northwind.com', 'Sales', 'viewer', 'pending', null],
    [1037, 'Jess Choi', 'j.choi@studio.io', 'Design', 'editor', 'active', '20T19:21'],
    [1036, 'Rita Gomez', 'rita@northwind.com', 'Operations', 'admin', 'active', '20T09:00'],
    [1035, 'Marcus Wei', 'm.wei@northwind.com', 'Executive', 'owner', 'active', '19T22:14'],
    [1034, 'Yuki Tanaka', 'y.tanaka@studio.io', 'Engineering', 'editor', 'suspended', '18T13:47'],
    [1033, 'Carla Brun', 'c.brun@northwind.com', 'Finance', 'viewer', 'active', '18T10:30'],
    [1032, 'Diego Pinto', 'd.pinto@studio.io', 'Design', 'editor', 'active', '17T16:55'],
    [1031, 'Hannah Bell', 'h.bell@northwind.com', 'Engineering', 'admin', 'active', '17T09:12'],
    [1030, 'Omar Saleh', 'o.saleh@studio.io', 'Sales', 'viewer', 'pending', null],
    [1029, 'Iris Larsen', 'i.larsen@northwind.com', 'Marketing', 'editor', 'active', '16T11:08'],
    [1028, 'Tom Park', 't.park@studio.io', 'Engineering', 'editor', 'active', '15T17:42'],
  ].map(([number, name, email, department, role, status, date]) => ({
    id: `USR-${number}`, name, email, department, role, status,
    lastActive: date && `2026-04-${date}:00.000Z`,
  }));

  const activity = [
    ['22T09:42', currentUser, 'role', 'John Doe changed Sara Kim’s role to admin.', 'USR-1042'],
    ['21T11:54', 'Sara Kim', 'invite', 'Sara Kim invited Paolo Vega as a viewer.', 'USR-1038'],
    ['19T14:15', 'Marcus Wei', 'suspend', 'Marcus Wei suspended access for Yuki Tanaka.', 'USR-1034'],
    ['16T14:20', currentUser, 'invite', 'John Doe invited Omar Saleh as a viewer.', 'USR-1030'],
  ].map(([date, actor, type, message, memberId]) => ({
    id: `seed-${memberId}`, at: `2026-04-${date}:00.000Z`, actor, type, message, memberId,
  }));

  return { settings: { name: 'Gentelella', defaultRole: 'viewer' }, members, activity };
}

function validName(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
}

function validMember(member) {
  return member && typeof member.id === 'string' && /^USR-\d+$/.test(member.id) &&
    validName(member.name) && typeof member.email === 'string' && emailPattern.test(member.email) &&
    typeof member.department === 'string' &&
    (member.role === 'owner' || INVITE_ROLES.includes(member.role)) &&
    memberStatuses.includes(member.status) && (member.role !== 'owner' || member.status === 'active') &&
    (member.lastActive === null || Number.isFinite(Date.parse(member.lastActive)));
}

function validActivity(event) {
  return event && typeof event.id === 'string' && Number.isFinite(Date.parse(event.at)) &&
    validName(event.actor) && typeof event.type === 'string' && typeof event.message === 'string' &&
    (event.memberId === null || typeof event.memberId === 'string');
}

function validWorkspace(state) {
  return validName(state?.settings?.name) && INVITE_ROLES.includes(state.settings.defaultRole) &&
    Array.isArray(state.members) && state.members.every(validMember) &&
    state.members.some(member => member.id === OWNER_ID && member.role === 'owner') &&
    Array.isArray(state.activity) && state.activity.every(validActivity);
}

// Retain the last usable snapshot when the browser denies storage access or a write exceeds quota.
const seed = JSON.stringify(seedWorkspace());
let snapshot = seed;
let observedRaw;

export function readWorkspace() {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw !== observedRaw) {
      observedRaw = raw;
      snapshot = raw && validWorkspace(JSON.parse(raw)) ? raw : seed;
    }
  } catch (error) {
    if (error instanceof SyntaxError) snapshot = seed;
  }
  return JSON.parse(snapshot);
}

function notifySubscribers() {
  const state = readWorkspace();
  subscribers.forEach(listener => listener(state));
}

function onStorage(event) {
  if (event.key === null || event.key === storageKey) notifySubscribers();
}

export function subscribeWorkspace(listener) {
  if (!subscribers.size) window.addEventListener('storage', onStorage);
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
    if (!subscribers.size) window.removeEventListener('storage', onStorage);
  };
}

function recordActivity(state, type, description, memberId = null) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(2)), part => part.toString(16)).join('-');
  state.activity.unshift({
    id, at: new Date().toISOString(), actor: currentUser, type,
    message: `${currentUser} ${description}.`, memberId,
  });
}

function commit(state, ...event) {
  if (event.length) recordActivity(state, ...event);
  snapshot = JSON.stringify(state);
  try {
    window.localStorage.setItem(storageKey, snapshot);
    observedRaw = snapshot;
  } catch {
    // The in-memory snapshot remains available for the rest of the page session.
  }
  notifySubscribers();
  return state;
}

function checkRole(role) {
  if (!INVITE_ROLES.includes(role)) throw new Error('Choose an admin, editor, or viewer role.');
}

function editableMember(state, id) {
  const member = state.members.find(item => item.id === id);
  if (!member) throw new Error('This member is no longer in the workspace.');
  if (member.role === 'owner') throw new Error('Workspace owners have protected access.');
  return member;
}

export function inviteMember({ email = '', name = '', role, department = '' } = {}) {
  const state = readWorkspace();
  email = String(email).trim().toLowerCase();
  if (!emailPattern.test(email) || email.length > 254) throw new Error('Enter a valid email address.');
  if (state.members.some(member => member.email.toLowerCase() === email)) {
    throw new Error('A member or invitation already uses this email address.');
  }
  name = String(name).trim() || email.split('@')[0].slice(0, 80);
  department = String(department).trim();
  if (!validName(name) || department.length > 80) throw new Error('Use 80 characters or fewer for the name and department.');
  role = role ?? state.settings.defaultRole;
  checkRole(role);
  // Include cancelled invitations so a stale directory row cannot target a newer invitation.
  const numbers = [...state.members.map(member => member.id), ...state.activity.map(event => event.memberId)]
    .filter(id => id && /^USR-\d+$/.test(id)).map(id => Number(id.slice(4)));
  const id = `USR-${numbers.reduce((highest, number) => Math.max(highest, number), 0) + 1}`;
  state.members.unshift({ id, name, email, department, role, status: 'pending', lastActive: null });
  return commit(state, 'invite', `invited ${name} (${email}) with the ${role} role`, id);
}

export function cancelInvitation(id) {
  const state = readWorkspace();
  const member = editableMember(state, id);
  if (member.status !== 'pending') throw new Error('Only pending invitations can be cancelled.');
  state.members = state.members.filter(item => item.id !== id);
  return commit(state, 'cancel', `cancelled the invitation for ${member.name} (${member.email})`, id);
}

export function changeMemberRole(id, role) {
  return changeMemberRoles([id], role);
}

export function changeMemberRoles(ids, role) {
  const state = readWorkspace();
  checkRole(role);
  // Validate the entire selection before recording any changes. Notify the
  // directory and activity feed only once, even for a multi-page selection.
  const members = [...new Set(ids)].map(id => editableMember(state, id))
    .filter(member => member.role !== role);
  if (!members.length) return state;
  for (const member of members) {
    recordActivity(state, 'role', `changed ${member.name}’s role from ${member.role} to ${role}`, member.id);
    member.role = role;
  }
  return commit(state);
}

export function setMemberStatus(id, status) {
  const state = readWorkspace();
  const member = editableMember(state, id);
  if (!['active', 'suspended'].includes(status) || member.status === 'pending') {
    throw new Error('Only active or suspended members can change access.');
  }
  if (member.status === status) return state;
  member.status = status;
  return status === 'suspended'
    ? commit(state, 'suspend', `suspended access for ${member.name}`, id)
    : commit(state, 'reactivate', `restored access for ${member.name}`, id);
}

export function saveWorkspaceSettings({ name, defaultRole } = {}) {
  const state = readWorkspace();
  name = typeof name === 'string' ? name.trim() : '';
  if (!validName(name)) throw new Error('Enter a workspace name between 1 and 80 characters.');
  checkRole(defaultRole);
  const changes = [];
  if (name !== state.settings.name) changes.push(`renamed the workspace from “${state.settings.name}” to “${name}”`);
  if (defaultRole !== state.settings.defaultRole) changes.push(`set the default invitation role to ${defaultRole}`);
  if (!changes.length) return state;
  state.settings = { name, defaultRole };
  return commit(state, 'settings', changes.join(' and '));
}
