// Repeats the server's draw in the visitor's own browser, using the Web Crypto API.
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const bytes = (text) => new TextEncoder().encode(text);

export async function verifyDraw({ seed, commitment, prizes }) {
  const fingerprintMatches = hex(await crypto.subtle.digest('SHA-256', bytes(seed))) === commitment;
  const key = await crypto.subtle.importKey('raw', bytes(seed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

  const results = [];
  for (const prize of prizes) {
    const scored = await Promise.all(
      prize.tickets.map(async (ticket) => [hex(await crypto.subtle.sign('HMAC', key, bytes(`${prize.prizeId}:${ticket}`))), ticket]),
    );
    const order = scored.sort(([a], [b]) => (a < b ? -1 : 1)).map(([, ticket]) => ticket);
    const expected = order.filter((t) => !prize.skipped.includes(t)).slice(0, prize.winners.length);
    const matches = expected.length === prize.winners.length && expected.every((t) => prize.winners.includes(t));
    results.push({ prizeId: prize.prizeId, name: prize.name, matches });
  }
  return { fingerprintMatches, results };
}
