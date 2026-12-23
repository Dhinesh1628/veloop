import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { demoUser } from '../data/giveawayData';
import { useData } from './DataContext';
import * as api from '../services/api';
import { checkCredentials, findAccount, registerAccount, WELCOME_BALANCES } from '../services/mockAuth';

// User state. In mock mode it lives in localStorage, in API mode it comes from the backend.
const AppContext = createContext(null);
const DAY = 24 * 60 * 60 * 1000;
const LOW_BALANCES = { VE: 120, SVE: 80, TOKEN: 300 };

const initialState = {
  loggedIn: false,
  userId: demoUser.id,
  role: 'user',
  status: 'active', // active | ended | upcoming
  lowBalance: false,
  balances: demoUser.balances,
  joined: [], // prize ids
  entries: [],
  claimed: false,
  claimStatus: 'none', // none | submitted | processing | delivered
  claimDetails: null,
  claimExpired: false, // demo switch
};

// what belongs to one account, so switching accounts doesn't share a wallet or an entry
const WALLET_KEYS = ['balances', 'joined', 'entries', 'claimed', 'claimStatus', 'claimDetails'];

function startingWallet(id) {
  const balances =
    id === 'VE90001' ? { VE: 1000, SVE: 1000, TOKEN: 2000 } : id === 'VE10025' || id === 'VE20001' ? demoUser.balances : WELCOME_BALANCES;
  return { balances, joined: [], entries: [], claimed: false, claimStatus: 'none', claimDetails: null };
}

function switchAccount(prev, account) {
  const current = Object.fromEntries(WALLET_KEYS.map((key) => [key, prev[key]]));
  const wallets = { ...prev.wallets, [prev.userId]: current };
  return {
    ...prev,
    ...(wallets[account.id] || startingWallet(account.id)),
    wallets,
    loggedIn: true,
    userId: account.id,
    role: account.role,
    lowBalance: account.id === 'VE20001',
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem('veloop-demo');
    if (!raw) return initialState;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return initialState;
    const balances =
      parsed.balances && typeof parsed.balances === 'object' && !Array.isArray(parsed.balances)
        ? {
            VE: Number.isFinite(Number(parsed.balances.VE)) ? Number(parsed.balances.VE) : demoUser.balances.VE,
            SVE: Number.isFinite(Number(parsed.balances.SVE)) ? Number(parsed.balances.SVE) : demoUser.balances.SVE,
            TOKEN: Number.isFinite(Number(parsed.balances.TOKEN)) ? Number(parsed.balances.TOKEN) : demoUser.balances.TOKEN,
          }
        : initialState.balances;
    // "keep me signed in" left unticked: the session ends with the browser tab
    const expired = parsed.sessionOnly && !sessionStorage.getItem('veloop-session');
    return {
      ...initialState,
      ...parsed,
      loggedIn: Boolean(parsed.loggedIn) && !expired,
      balances,
      joined: Array.isArray(parsed.joined) ? parsed.joined : [],
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      status: ['active', 'ended', 'upcoming'].includes(parsed.status) ? parsed.status : initialState.status,
    };
  } catch {
    return initialState;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function useMockState() {
  const { giveaway } = useData();
  const [state, setState] = useState(loadState);
  const [nextStart] = useState(() => new Date(Date.now() + 3 * DAY).toISOString());

  useEffect(() => {
    localStorage.setItem('veloop-demo', JSON.stringify(state));
  }, [state]);

  const update = (changes) => setState((prev) => ({ ...prev, ...changes }));
  const balances = state.lowBalance ? LOW_BALANCES : state.balances;
  const user = state.loggedIn
    ? {
        ...demoUser,
        name: state.names?.[state.userId] || findAccount(state.userId)?.name || demoUser.name,
        id: state.userId || demoUser.id,
        role: state.role || 'user',
        balances,
      }
    : null;

  async function joinPrize(prize) {
    await wait(1000); // fake network delay
    setState((prev) => {
      if (prev.joined.length > 0) return prev; // one entry per giveaway
      const current = prev.lowBalance ? LOW_BALANCES : prev.balances;
      const balanceBefore = current[prize.currency];
      const balanceAfter = Math.max(0, balanceBefore - prize.entryFee);
      const entry = {
        id: `mock-${Date.now()}`,
        giveawayId: giveaway?.id || 'GW-2026-12',
        giveawayTitle: giveaway?.title || 'December Giveaway',
        prizeId: prize.id,
        prizeName: prize.name,
        currency: prize.currency,
        amount: prize.entryFee,
        balanceBefore,
        balanceAfter,
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        lowBalance: false,
        joined: [...prev.joined, prize.id],
        entries: [entry, ...(prev.entries || [])],
        balances: prev.lowBalance ? prev.balances : { ...current, [prize.currency]: balanceAfter },
      };
    });
  }

  function earnBonus(currency, amount) {
    setState((prev) => {
      const current = prev.lowBalance ? LOW_BALANCES : prev.balances;
      return { ...prev, lowBalance: false, balances: { ...current, [currency]: current[currency] + amount } };
    });
  }

  async function submitClaim(details) {
    await wait(800);
    update({ claimed: true, claimStatus: 'submitted', claimDetails: details || null });
  }

  function advanceClaimStatus() {
    setState((prev) => ({ ...prev, claimStatus: prev.claimStatus === 'submitted' ? 'processing' : 'delivered' }));
  }

  return {
    ...state,
    user,
    authReady: true,
    updateName: async (name) => setState((prev) => ({ ...prev, names: { ...prev.names, [prev.userId]: name } })),
    nextStart,
    endDate: giveaway?.endDate,
    joinPrize,
    earnBonus,
    getHistory: async () => state.entries || [],
    async login(identifier, password, remember = true) {
      await wait(500);
      // no arguments = the Preview panel's shortcut into the demo account
      const account = identifier ? await checkCredentials(identifier, password) : findAccount('VE10025');
      if (!remember) sessionStorage.setItem('veloop-session', '1');
      setState((prev) => ({ ...switchAccount(prev, account), sessionOnly: !remember }));
      return { userId: account.id, role: account.role };
    },
    async register(details) {
      await wait(700);
      const account = await registerAccount(details);
      setState((prev) => ({ ...switchAccount(prev, account), sessionOnly: false }));
      return { userId: account.id, role: account.role };
    },
    logout: () => update({ loggedIn: false }),
    setStatus: (status) => update({ status, claimed: false, claimStatus: 'none', claimDetails: null }),
    setLowBalance: (lowBalance) => update({ lowBalance }),
    setClaimExpired: (claimExpired) => update({ claimExpired, claimed: false, claimStatus: 'none', claimDetails: null }),
    submitClaim,
    advanceClaimStatus,
    reset: () => {
      localStorage.removeItem('veloop-fail');
      setState(initialState);
    },
  };
}

function useApiState() {
  const { giveaway, nextStartDate, reload } = useData();
  const [me, setMe] = useState(null);
  const [authReady, setAuthReady] = useState(() => !api.getToken());
  const endedReloadedForRef = useRef(null);

  async function refreshMe(throwOnError = false) {
    try {
      const data = await api.getMe();
      setMe(data);
      return data;
    } catch (err) {
      const isAuthError =
        err?.status === 401 ||
        err?.status === 403 ||
        err?.code === 'ACCOUNT_BLOCKED' ||
        err?.code === 'INVALID_TOKEN' ||
        err?.code === 'TOKEN_EXPIRED';
      if (isAuthError) {
        api.setToken(null);
        setMe(null);
      }
      if (throwOnError) throw err;
      return null;
    }
  }

  useEffect(() => {
    if (api.getToken()) refreshMe().finally(() => setAuthReady(true));
    const signedOut = () => setMe(null);
    window.addEventListener('veloop-signed-out', signedOut);
    return () => window.removeEventListener('veloop-signed-out', signedOut);
  }, []);

  const claim = me?.claim;

  return {
    loggedIn: Boolean(me),
    authReady,
    async updateName(name) {
      await api.updateMe(name);
      await refreshMe();
    },
    user: me ? { id: me.user.userId, name: me.user.name, role: me.user.role || 'user', balances: me.user.balances } : null,
    joined: me?.joined || [],
    status: giveaway?.status || 'active', // decided by the server, not the browser
    nextStart: nextStartDate,
    endDate: giveaway?.endDate,
    claimed: Boolean(claim),
    claimStatus: claim?.status || 'none',
    claimDetails: claim?.destination || null,
    lowBalance: false,
    claimExpired: false, // the server enforces the real deadline

    async register(details) {
      const { token } = await api.register(details);
      api.setToken(token);
      return (await refreshMe(true))?.user || null;
    },
    async login(userId, password, remember = true) {
      const { token } = await api.login(userId, password);
      api.setToken(token, remember);
      try {
        const data = await refreshMe(true);
        return data?.user || null;
      } catch (err) {
        api.setToken(null);
        setMe(null);
        throw err;
      }
    },
    logout() {
      api.setToken(null);
      setMe(null);
    },
    async getHistory() {
      const data = await api.getMyHistory();
      return data.entries || [];
    },
    async joinPrize(prize, idempotencyKey) {
      await api.joinGiveaway(giveaway.id, prize.id, idempotencyKey || crypto.randomUUID());
      await Promise.all([refreshMe(), reload()]);
    },
    async submitClaim(details) {
      await api.submitClaim(giveaway.id, details);
      await refreshMe();
    },
    advanceClaimStatus: refreshMe,
    setStatus: (nextStatus) => {
      if (nextStatus === 'ended' && giveaway?.id && endedReloadedForRef.current !== giveaway.id) {
        endedReloadedForRef.current = giveaway.id;
        reload();
      }
    },
    // These only exist to demo states in mock mode
    earnBonus: () => {},
    setLowBalance: () => {},
    setClaimExpired: () => {},
    reset: () => {},
  };
}

const useAppState = api.useApiMode ? useApiState : useMockState;

export function AppProvider({ children }) {
  const value = useAppState();
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}
