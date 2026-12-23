# Giveaway API

Node.js, Express, MongoDB (Mongoose).

Base URL: `http://localhost:5000/api`

Errors always come back as `{ "code": "ERROR_CODE", "details": {...} }`. The frontend turns the code into a message.

## Endpoints

### POST /auth/login
Login for the seeded demo accounts (password `demo1234`). **Replace with the real VELOOP auth.**

- Auth: none
- Body: `{ "userId": "VE10025", "password": "..." }`
- 200: `{ "token": "..." }` (JWT, 2 hours)
- Errors: `VALIDATION_ERROR` 400, `INVALID_CREDENTIALS` 401, `RATE_LIMITED` 429

### GET /me
- Auth: Bearer token
- 200:
```json
{
  "user": { "userId": "VE10025", "name": "Demo User", "balances": { "VE": 850, "SVE": 1200, "TOKEN": 1500 } },
  "joined": ["PRIZE-003"],
  "claim": { "status": "submitted", "destination": { "city": "Hyderabad", "state": "Telangana" } }
}
```
`claim` is `null` until the user submits one. Only a short summary of the claim is returned, never the full address or phone.

- Errors: `LOGIN_REQUIRED` 401

### GET /giveaways/current
- Auth: none
- 200: `{ "giveaway": { id, title, status, startDate, endDate, participants }, "prizes": [ { id, slug, name, type, winnerCount, participants, entryFee, currency, ... } ] }`
- `status` is worked out from the server clock: `upcoming`, `active` or `ended`
- Errors: `GIVEAWAY_NOT_FOUND` 404

### GET /giveaways/previous
- Auth: none
- 200: `{ "winners": [ { "userId": "VE****82", "prize": "iPhone 15 Pro", "giveaway": "November Giveaway", "date": "20 Nov 2026" } ] }`

### GET /giveaways/:id/winners
- Auth: optional
- While the giveaway is running: `{ "announced": false, "winners": {} }`
- After it ends: `{ "announced": true, "winners": { "PRIZE-001": ["VE****47"], "PRIZE-002": ["VE10025", "VE****81", "VE****64"] } }`
- IDs are masked. The logged in user sees their own ID unmasked so the page can show "(You)".
- Errors: `GIVEAWAY_NOT_FOUND` 404

### POST /auth/register
Body: `{ name, email, phone, password, acceptTerms: true }`. Password: 8+ characters with a letter and a number. 201: `{ token }`. Errors: `VALIDATION_ERROR` (422, `details.fields`), `EMAIL_TAKEN` (409), `RATE_LIMITED` (429). New accounts get a demo welcome balance.

`POST /auth/login` takes a member ID or an email in `userId`.

### GET /giveaways/:id
Same shape as `/giveaways/current`. Upcoming giveaways return 404.

### GET /giveaways/previous/winners
Alias of `/giveaways/previous`.

### GET /giveaways/:id/my-status
- Auth: Bearer token. 200: `{ "status": "active", "joined": ["PRIZE-001"] }`

### GET /giveaways/:id/my-claim
- Auth: Bearer token. 200: `{ "claims": [{ "prizeId": "PRIZE-002", "status": "submitted" }] }`

### POST /giveaways/:id/join
- Auth: Bearer token
- Headers: `Idempotency-Key: <random id>` (optional, recommended)
- Body: `{ "prizeId": "PRIZE-003" }`
- The fee, currency and user are taken from the database and the token. Anything else in the body (amount, currency, userId) is ignored.
- 201: `{ transactionId, prizeId, currency, amount, balanceBefore, balanceAfter }`
- 200: same body, when the same Idempotency-Key is sent again (no second charge)
- Errors:

| Code | Status | When |
| --- | --- | --- |
| `LOGIN_REQUIRED` | 401 | no or invalid token |
| `VALIDATION_ERROR` | 400 | missing prizeId |
| `GIVEAWAY_NOT_FOUND` | 404 | unknown giveaway |
| `PRIZE_NOT_FOUND` | 404 | unknown prize |
| `GIVEAWAY_NOT_ACTIVE` | 400 | not started yet |
| `GIVEAWAY_ENDED` | 400 | already ended |
| `ALREADY_PARTICIPATING` | 409 | already joined this prize |
| `INSUFFICIENT_VE_BALANCE`, `..._SVE_...`, `..._TOKEN_...` | 402 | details: `{ currency, shortBy }` |
| `RATE_LIMITED` | 429 | more than 20 requests a minute |

How the join is protected:
1. The balance is deducted with a single conditional update (`balance >= fee`), so it can't go negative.
2. The deduction, the participation and the transaction record are written in one MongoDB transaction. If any step fails, nothing is saved.
3. A unique index on (user, giveaway, prize) stops two requests at the same moment from both creating an entry.
4. The idempotency key means a double click returns the first result instead of charging again.

### POST /giveaways/:id/claim
- Auth: Bearer token
- Body: `{ "details": { ... } }`
- The server finds the winner record for the logged in user, and the prize type decides the fields:
  - physical: `fullName`, `phone` (10 digits, starts 6-9), `address`, `city`, `state`, `pin` (6 digits)
  - gift_card / digital: `email`
- Extra fields are dropped. Claim details are never returned by any public endpoint.
- 201: `{ "status": "submitted" }`
- Errors: `CLAIM_NOT_ALLOWED` 403 (not a winner, or giveaway not ended), `VALIDATION_ERROR` 422 (details: `{ fields: [...] }`), `CLAIM_ALREADY_SUBMITTED` 409, `CLAIM_EXPIRED` 410 (more than 7 days after the end)

### GET /me/history
- Auth: Bearer token
- 200: `{ "entries": [ { id, giveawayId, giveawayTitle, prizeId, prizeName, currency, amount, balanceBefore, balanceAfter, status, createdAt } ] }`

### Admin Endpoints (requires `role: "admin"`, demo user `VE90001`)
- `GET /admin/overview` — current giveaway summary, submitted claims, and recent audit/risk logs
- `PATCH /admin/claims/:claimId/status` — body `{ "status": "submitted" | "processing" | "delivered" }`
- `POST /admin/giveaways/:id/end` — marks an active giveaway as ended
- `POST /admin/giveaways/:id/select-winners` — runs winner selection after giveaway ends

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:memory` | API with a temporary in-memory database and demo data |
| `npm run dev` | API using `MONGO_URI` from `.env` |
| `npm run seed` | Reset the database to demo data (`-- --ended` to end the giveaway) |
| `npm run select-winners -- GW-2026-12` | Pick random winners for an ended giveaway |
| `npm test` | 13 API tests against an in-memory database |

Winner selection is a script, not an endpoint, so it can't be triggered from a browser.

## Environment

See `.env.example`. `MONGO_URI` must point to a replica set (MongoDB Atlas works) because joins use transactions.

## Member management and export (admin only)

### GET /admin/members?search=VE10
- 200: `{ "members": [{ "userId", "name", "role", "blocked" }] }` (up to 10, blocked first)

### PATCH /admin/members/:userId/block
- Body: `{ "blocked": true }` or `{ "blocked": false }`
- Errors: `USER_NOT_FOUND` 404, `CANNOT_BLOCK_ADMIN` 400, `ADMIN_REQUIRED` 403
- A blocked member gets `ACCOUNT_BLOCKED` 403 from the join and claim endpoints.

### GET /admin/claims/export
- 200: CSV of the current giveaway's claims, including delivery details. Each export is audit logged.

## Deploying behind a proxy

Set `TRUST_PROXY=1` (already in `render.yaml`). Without it every visitor appears to have the proxy's IP, which breaks the rate limits and the fraud check.

## Giveaway lifecycle

`GET /giveaways/current` returns `{ giveaway, prizes, nextStartDate }`. `giveaway` is `null` when none has started. `nextStartDate` is `null` until one is scheduled.

### POST /admin/giveaways (admin only)
Schedules the next giveaway with the same prizes as the current one.
- Body: `{ "title": "January Giveaway", "startAt": "2027-01-15T10:00:00Z", "durationDays": 14 }`
- 201: `{ "id", "title", "startDate", "endDate" }`
- Errors: `VALIDATION_ERROR` 400, `START_TOO_EARLY` 400 (less than 7 days after the current one closes), `NEXT_ALREADY_SCHEDULED` 409
