// Accounts for the browser-only demo. A real deployment uses the backend; nothing here is secure storage.
import { demoUser } from '../data/giveawayData';

export const DEMO_PASSWORD = 'demo1234';
export const WELCOME_BALANCES = { VE: 500, SVE: 500, TOKEN: 2000 };

const KEY = 'veloop-accounts';
const DEMOS = {
  VE10025: { id: 'VE10025', name: demoUser.name, role: 'user' },
  VE20001: { id: 'VE20001', name: 'Low Balance User', role: 'user' },
  VE90001: { id: 'VE90001', name: 'Admin User', role: 'admin' },
};
let failures = 0;
let lockedUntil = 0;

function accounts() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const toHex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

// passwords are never kept as typed, even in the demo
async function hash(password, salt) {
  const data = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', data.encode(password), 'PBKDF2', false, ['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: data.encode(salt), iterations: 100000 }, key, 256));
}

export function findAccount(id) {
  return DEMOS[id] || accounts().find((a) => a.id === id) || null;
}

export async function registerAccount({ name, email, phone, password }) {
  const list = accounts();
  const address = email.trim().toLowerCase();
  if (list.some((a) => a.email === address)) throw { code: 'EMAIL_TAKEN' };
  let id;
  do id = `VE${40000 + Math.floor(Math.random() * 50000)}`;
  while (findAccount(id));
  const salt = crypto.randomUUID();
  const account = { id, name: name.trim(), email: address, phone, role: 'user', salt, hash: await hash(password, salt) };
  localStorage.setItem(KEY, JSON.stringify([...list, account]));
  return account;
}

export async function checkCredentials(identifier, password) {
  if (Date.now() < lockedUntil) throw { code: 'RATE_LIMITED' };
  const value = identifier.trim();
  let account = DEMOS[value.toUpperCase()];
  let valid = Boolean(account) && password === DEMO_PASSWORD;
  if (!account) {
    account = accounts().find((a) => a.id === value.toUpperCase() || a.email === value.toLowerCase());
    valid = Boolean(account) && (await hash(password, account.salt)) === account.hash;
  }
  if (!valid) {
    failures += 1;
    if (failures >= 5) {
      failures = 0;
      lockedUntil = Date.now() + 30000;
    }
    throw { code: 'INVALID_CREDENTIALS' };
  }
  failures = 0;
  return account;
}
