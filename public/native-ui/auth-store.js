import { invalidProfileField } from './auth-session.js';

const databaseName = 'gentelella-desk-demo-accounts-v1';
const accountStore = 'accounts';
const iterations = 600000;
const fieldMessages = {
  name: 'Enter a name of up to 80 characters.',
  email: 'Enter a valid demo email address.',
  workspace: 'Use up to 48 lowercase letters and numbers with single hyphens between words.',
  password: 'Use a demo password between 12 and 128 characters.',
};

function fieldError(field, message) {
  return Object.assign(new Error(message), { field });
}

function storageError() {
  return new Error('Your browser could not access demo accounts. Check browser storage and try again.');
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(accountStore, { keyPath: 'email' });
      store.createIndex('workspace', 'workspace', { unique: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessAccounts(mode, operation) {
  let database;
  try {
    database = await openDatabase();
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(accountStore, mode);
      const request = operation(transaction.objectStore(accountStore));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    if (error?.name === 'ConstraintError') throw error;
    throw storageError();
  } finally {
    database?.close();
  }
}

function normalizedEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

async function deriveVerifier(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('Open the demo on HTTPS or localhost to use a demo password.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations, salt }, key, 256);
  return new Uint8Array(bits);
}

export async function registerAccount({ name, email, workspace, password }) {
  const account = {
    name: typeof name === 'string' ? name.trim() : '',
    email: normalizedEmail(email),
    workspace: typeof workspace === 'string' ? workspace.trim() : '',
  };
  const invalid = invalidProfileField(account);
  if (invalid) throw fieldError(invalid, fieldMessages[invalid]);
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw fieldError('password', fieldMessages.password);
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const verifier = await deriveVerifier(password, salt);
  try {
    await accessAccounts('readwrite', store => store.add({ ...account, salt, verifier }));
  } catch (error) {
    if (error.name !== 'ConstraintError') throw error;
    const existing = await accessAccounts('readonly', store => store.getKey(account.email));
    if (existing) throw fieldError('email', 'An account already uses this email in this browser.');
    throw fieldError('workspace', 'This workspace name is already in use in this browser.');
  }
  return account;
}

export async function verifyAccount({ email, password }) {
  const invalid = new Error('The email or password is incorrect.');
  if (typeof password !== 'string' || !password.length || password.length > 128) throw invalid;
  const record = await accessAccounts('readonly', store => store.get(normalizedEmail(email)));
  if (!record || invalidProfileField(record) || !(record.salt instanceof Uint8Array) || record.salt.length !== 16 ||
    !(record.verifier instanceof Uint8Array) || record.verifier.length !== 32) throw invalid;
  const verifier = await deriveVerifier(password, record.salt);
  let difference = 0;
  for (let i = 0; i < verifier.length; i++) difference |= verifier[i] ^ record.verifier[i];
  if (difference) throw invalid;
  return { name: record.name, email: record.email, workspace: record.workspace };
}
