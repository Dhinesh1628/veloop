export class ApiError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// VE10482 -> VE****82
export function maskUserId(id) {
  return id.slice(0, 2) + '****' + id.slice(-2);
}

export function formatPrize(prize) {
  return {
    id: prize.prizeId,
    slug: prize.slug,
    position: prize.position,
    name: prize.name,
    description: prize.description,
    image: prize.image,
    type: prize.type,
    winnerCount: prize.winnerCount,
    participants: prize.participants,
    entryFee: prize.entryFee,
    currency: prize.currency,
    highlights: prize.highlights,
  };
}

export function formatGiveaway(giveaway) {
  return {
    id: giveaway.giveawayId,
    title: giveaway.title,
    status: giveaway.getStatus(),
    startDate: giveaway.startAt,
    endDate: giveaway.endAt,
    participants: giveaway.prizes.reduce((sum, p) => sum + p.participants, 0),
  };
}
