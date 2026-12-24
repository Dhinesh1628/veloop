// Keeps rate limit counts in the database, so every server instance shares them.
import RateHit from '../models/RateHit.js';

export class MongoStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.localKeys = false;
  }

  init({ windowMs }) {
    this.windowMs = windowMs;
  }

  async increment(key) {
    const now = new Date();
    const fresh = { $gt: [{ $ifNull: ['$resetAt', new Date(0)] }, now] };
    const update = [{
      $set: {
        count: { $cond: [fresh, { $add: ['$count', 1] }, 1] },
        resetAt: { $cond: [fresh, '$resetAt', new Date(now.getTime() + this.windowMs)] },
      },
    }];
    const filter = { key: this.prefix + key };
    const options = { upsert: true, returnDocument: 'after', updatePipeline: true };
    // two first requests can race to create the counter; the second try finds it
    const hit = await RateHit.findOneAndUpdate(filter, update, options).catch(() => RateHit.findOneAndUpdate(filter, update, options));
    return { totalHits: hit.count, resetTime: hit.resetAt };
  }

  async decrement(key) {
    await RateHit.updateOne({ key: this.prefix + key }, { $inc: { count: -1 } });
  }

  async resetKey(key) {
    await RateHit.deleteOne({ key: this.prefix + key });
  }
}
