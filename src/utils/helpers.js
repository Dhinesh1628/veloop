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

// Studio cut-outs of the bundled photos. Any other image path from the server is used as it is.
const CUTOUTS = {
  '/assets/prizes/iphone.jpg': '/assets/prizes/iphone.webp',
  '/assets/prizes/watch.jpg': '/assets/prizes/watch.webp',
  '/assets/prizes/airpods.jpg': '/assets/prizes/airpods.webp',
};

export function productImage(path) {
  return CUTOUTS[path] || path;
}
