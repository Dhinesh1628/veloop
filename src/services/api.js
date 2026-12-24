import * as mock from '../data/giveawayData';

// When VITE_API_URL is set the app talks to the Express backend.
// Without it, it uses the mock data so the frontend still works on its own.
// `npm run dev:api` uses the local backend on port 5000.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.MODE === 'api' ? 'http://localhost:5000' : '');
export const useApiMode = Boolean(API_URL);

const errorMessages = {
  INVALID_CREDENTIALS: 'Wrong member ID, email or password.',
  EMAIL_TAKEN: 'An account with this email already exists. Log in instead.',
  LOGIN_REQUIRED: 'Please log in first.',
  GIVEAWAY_NOT_FOUND: 'This giveaway could not be found.',
  GIVEAWAY_NOT_ACTIVE: 'This giveaway has not started yet.',
  GIVEAWAY_ENDED: 'This giveaway has ended. Check the winners list.',
  PRIZE_NOT_FOUND: 'This prize could not be found.',
  ALREADY_PARTICIPATING: "You've already entered this giveaway.",
  INSUFFICIENT_VE_BALANCE: "You don't have enough VEs to join.",
  INSUFFICIENT_SVE_BALANCE: "You don't have enough SVEs to join.",
  INSUFFICIENT_TOKEN_BALANCE: "You don't have enough Tokens to join.",
  CLAIM_NOT_ALLOWED: 'Only the winner can claim this prize.',
  CLAIM_ALREADY_SUBMITTED: 'You have already submitted your claim.',
  SUSPICIOUS_ACTIVITY: 'Too many attempts from this device or network. Please try again later.',
  ACCOUNT_BLOCKED: 'Your account is blocked from giveaways. Contact VELOOP support.',
  CANNOT_BLOCK_ADMIN: 'Admin accounts cannot be blocked.',
  NEXT_ALREADY_SCHEDULED: 'The next giveaway is already scheduled.',
  START_TOO_EARLY: 'Start at least 7 days after this giveaway closes, so winners can claim.',
  ADMIN_REQUIRED: 'Admin access is required for this action.',
  MEMBER_ONLY: "Admin accounts can't enter giveaways or claim prizes.",
  INVALID_TOKEN: 'Your session is invalid. Please log in again.',
  TOKEN_EXPIRED: 'Your session has expired. Please log in again.',
  CLAIM_EXPIRED: 'The claim window for this prize has expired.',
  GIVEAWAY_NOT_ENDED: 'Winner selection is available only after the giveaway ends.',
  VALIDATION_ERROR: 'Please check the details you entered.',
  RATE_LIMITED: 'Too many attempts. Please wait a minute and try again.',
  JOINS_PAUSED: 'Entries are paused right now. Please try again later.',
  GIVEAWAY_LOCKED: 'This cannot be changed once entries are open or the giveaway has closed.',
  INVALID_DATES: 'Check the dates: the end must be after the start, at most 60 days later, and not in the past.',
  ALREADY_PUBLISHED: 'This has already been published.',
  NOT_PUBLISHED: 'Publish the giveaway first.',
  WINNER_NOT_ELIGIBLE: 'This winner is not eligible. Disqualify them and run selection again.',
  WINNERS_NOT_VERIFIED: 'Verify every winner before publishing.',
  NOTHING_TO_PUBLISH: 'There are no winners waiting to be published.',
  CLAIM_CLOSED: 'This claim is already closed.',
  USER_NOT_FOUND: 'That member was not found.',
  WRONG_PASSWORD: 'Your current password is wrong.',
  WEAK_PASSWORD: 'Use a new password of at least 8 characters with a letter and a number.',
  DEMO_ACCOUNT: 'Shared demo accounts keep their password. Create your own account to change one.',
  NETWORK_ERROR: "Couldn't reach the server. Check your connection and try again.",
};

export function getErrorMessage(error) {
  return errorMessages[error?.code] || 'Something went wrong. Please try again.';
}

export function getToken() {
  return localStorage.getItem('veloop-token') || sessionStorage.getItem('veloop-token');
}

export function setToken(token, remember = true) {
  localStorage.removeItem('veloop-token');
  sessionStorage.removeItem('veloop-token');
  if (token) (remember ? localStorage : sessionStorage).setItem('veloop-token', token);
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(API_URL + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw { code: 'NETWORK_ERROR' };
  }

  const data = await res.json().catch(() => ({}));
  // an expired or revoked session: forget it, so the pages stop looking signed in
  if (res.status === 401 && getToken() && !path.startsWith('/api/auth/')) {
    setToken(null);
    window.dispatchEvent(new Event('veloop-signed-out'));
  }
  if (!res.ok) throw { code: data.code || 'UNKNOWN', status: res.status, details: data.details };
  return data;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- giveaway data ----

export async function getGiveawayData() {
  if (!useApiMode) {
    await wait(500);
    if (localStorage.getItem('veloop-fail') === '1') throw { code: 'NETWORK_ERROR' };
    return {
      giveaway: mock.giveaway,
      prizes: mock.prizes,
      currentWinners: mock.currentWinners,
      previousWinners: mock.previousWinners,
    };
  }

  const { giveaway, prizes, nextStartDate } = await request('/api/giveaways/current');
  if (!giveaway) return { giveaway: null, prizes: [], currentWinners: {}, previousWinners: [], nextStartDate };
  const [winners, previous] = await Promise.all([
    request(`/api/giveaways/${giveaway.id}/winners`),
    request('/api/giveaways/previous'),
  ]);
  return {
    giveaway,
    prizes,
    currentWinners: winners.winners, // {} until the giveaway has ended
    previousWinners: previous.winners,
    nextStartDate,
  };
}

// ---- user (API mode only, mock mode keeps this in AppContext) ----

export function login(userId, password) {
  return request('/api/auth/login', { method: 'POST', body: JSON.stringify({ userId: userId.trim(), password }) });
}

export function register(details) {
  return request('/api/auth/register', { method: 'POST', body: JSON.stringify(details) });
}

export function getMe() {
  return request('/api/me');
}

export function getMyHistory() {
  return request('/api/me/history');
}

function getDeviceId() {
  let id = localStorage.getItem('veloop-device');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('veloop-device', id);
  }
  return id;
}

export function joinGiveaway(giveawayId, prizeId, idempotencyKey) {
  return request(`/api/giveaways/${giveawayId}/join`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey, 'X-Device-Id': getDeviceId() },
    body: JSON.stringify({ prizeId }),
  });
}

export function submitClaim(giveawayId, details) {
  return request(`/api/giveaways/${giveawayId}/claim`, {
    method: 'POST',
    body: JSON.stringify({ details }),
  });
}

// every admin call goes through here; the server checks the role on each one
export function adminRequest(path, method = 'GET', body) {
  return request(`/api/admin${path}`, { method, body: body ? JSON.stringify(body) : undefined });
}

export function getDraw(id) {
  return request(`/api/giveaways/${id}/draw`);
}

export function getPublicGiveaways() {
  return request('/api/giveaways');
}

export function updateMe(name) {
  return request('/api/me', { method: 'PATCH', body: JSON.stringify({ name }) });
}

export async function changePassword(current, next) {
  const { token } = await request('/api/me/password', { method: 'POST', body: JSON.stringify({ current, next }) });
  // keep this device signed in, the same way it was before
  setToken(token, Boolean(localStorage.getItem('veloop-token')));
}

export async function downloadClaimsCsv() {
  let res;
  try {
    res = await fetch(API_URL + '/api/admin/claims/export', {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
  } catch {
    throw { code: 'NETWORK_ERROR' };
  }
  if (!res.ok) throw { code: (await res.json().catch(() => ({}))).code };

  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'claims.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
