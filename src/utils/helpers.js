const CURRENCY_NAMES = {
  VE: 'VEs',
  SVE: 'SVEs',
  TOKEN: 'Tokens',
};

export function formatFee(amount, currency) {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const label = CURRENCY_NAMES[currency] || currency || '';
  return `${num.toLocaleString('en-IN')}${label ? ` ${label}` : ''}`;
}

// VE10482 -> VE****82
export function maskUserId(id) {
  if (!id || typeof id !== 'string') return '****';
  if (id.length <= 4) return `${id[0]}***`;
  return id.slice(0, 2) + '****' + id.slice(-2);
}

export function formatNumber(n) {
  const num = Number.isFinite(Number(n)) ? Number(n) : 0;
  return num.toLocaleString('en-IN');
}

export function timeLeft(endDate) {
  const ms = new Date(endDate).getTime() - Date.now();
  if (ms <= 0) return 'Closed';
  const days = Math.floor(ms / 86400000);
  return days >= 1 ? `${days} ${days === 1 ? 'day' : 'days'} left` : `${Math.max(1, Math.floor(ms / 3600000))}h left`;
}
