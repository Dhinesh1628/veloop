// Validation shared by creating, editing and publishing giveaways.
import Giveaway from '../models/Giveaway.js';
import { ApiError } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;
export const CLAIM_DAYS = 7;
const MAX_DAYS = 60;
const IMAGE = /^(\/assets\/[\w\-./]{1,200}|https:\/\/[^\s"'<>]{1,300})$/;

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max + 1) : '');
const whole = (value, max) => Number.isInteger(value) && value >= 1 && value <= max;
const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prize';

export function parsePrizes(input, existing = []) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 12) throw new ApiError(400, 'VALIDATION_ERROR');
  const used = new Set();
  const ids = new Set();
  let highest = Math.max(0, ...existing.map((p) => Number(p.prizeId.split('-')[1]) || 0));

  return input.map((raw) => {
    const name = text(raw?.name, 80);
    const image = text(raw?.image, 320);
    const description = text(raw?.description, 300);
    const position = text(raw?.position, 40);
    const ok =
      name.length >= 2 && name.length <= 80 && description.length <= 300 && position.length <= 40 &&
      ['VE', 'SVE', 'TOKEN'].includes(raw.currency) && ['physical', 'gift_card', 'digital'].includes(raw.type) &&
      whole(raw.entryFee, 1000000) && whole(raw.winnerCount, 1000) && IMAGE.test(image) && !image.includes('..');
    if (!ok) throw new ApiError(400, 'VALIDATION_ERROR');

    const old = existing.find((p) => p.prizeId === (raw.id || raw.prizeId));
    const prizeId = old?.prizeId || `PRIZE-${String(++highest).padStart(3, '0')}`;
    if (ids.has(prizeId)) throw new ApiError(400, 'VALIDATION_ERROR');
    ids.add(prizeId);
    let slug = old?.slug || slugify(name);
    while (used.has(slug)) slug += '-2';
    used.add(slug);

    return {
      prizeId, slug, name, image, description, position,
      type: raw.type, currency: raw.currency, entryFee: raw.entryFee, winnerCount: raw.winnerCount,
      participants: old?.participants || 0,
      highlights: old?.highlights ? [...old.highlights] : [],
    };
  });
}

// A published giveaway must not cut off the one before it, and only one can be queued.
export async function checkWindow({ startAt, endAt, giveaway, publishing, started = false }) {
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) throw new ApiError(400, 'VALIDATION_ERROR');
  if (endAt <= startAt || endAt - startAt > MAX_DAYS * DAY) throw new ApiError(400, 'INVALID_DATES');
  if (started) {
    if (endAt.getTime() < Date.now()) throw new ApiError(400, 'INVALID_DATES');
  }
  if (!publishing) return;

  const others = await Giveaway.find({ _id: { $ne: giveaway?._id }, published: { $ne: false } });
  const queued = others.filter((g) => g.startAt > new Date());
  if (started) {
    // extending a live giveaway must still leave the claim window before the next one
    if (queued.some((g) => g.startAt - endAt < CLAIM_DAYS * DAY)) throw new ApiError(400, 'INVALID_DATES');
    return;
  }
  if (queued.length) throw new ApiError(409, 'NEXT_ALREADY_SCHEDULED');
  if (startAt.getTime() < Date.now() - 5 * 60 * 1000) throw new ApiError(400, 'INVALID_DATES');
  const lastEnd = Math.max(0, ...others.map((g) => g.endAt.getTime()));
  const earliest = lastEnd ? lastEnd + CLAIM_DAYS * DAY : 0;
  // a gap already long past does not hold anything back
  if (startAt.getTime() < earliest) throw new ApiError(400, 'START_TOO_EARLY', { earliest: new Date(earliest) });
}
