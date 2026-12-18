# VELOOP Rewards – Giveaway Page

Giveaway section for VELOOP Rewards. React + Vite, Bootstrap, CSS Modules.

## Progress

### Done (18 days)

| Day | Work |
| --- | --- |
| 1 | Project setup (Vite, React, Bootstrap, React Router, CSS Modules), folder structure, mock data for giveaway and prizes |
| 2 | Giveaway page: navbar, hero with countdown, stats, past winners ticker, prize cards |
| 3 | How it works, FAQ, footer, prize details page (`/giveaway/:slug`), responsive layout |
| 4 | Join flow: login required, balance check per currency (VEs / SVEs / Tokens), confirm popup, success, already joined, not enough balance |
| 5 | Giveaway states (active, ended, upcoming, auto-switch when the countdown ends), Winners and Previous Winners tabs with masked user IDs |
| 6 | Winner claim form (address for physical prizes, email for gift cards and vouchers), rules section, terms on the prize page, demo bar |
| 7 | API service layer (`src/services/api.js`), loading skeleton, error page with retry, friendly error messages |
| 8 | Backend setup: Express, MongoDB/Mongoose models (User, Giveaway, Participation, EntryTransaction, Winner, PrizeClaim, AuditLog), seed script |
| 9 | Demo login with JWT, auth middleware, read endpoints (current giveaway, previous winners, my status), CORS, Helmet, rate limiting |
| 10 | Join endpoint: fee and currency from the database, transaction (deduct + entry + record), unique index against duplicates, idempotency key |
| 11 | Winners endpoint (hidden until the giveaway ends, masked IDs), winner selection script, claim endpoint with validation by prize type |
| 12 | Frontend connected to the API, 13 API tests, API docs |
| 13 | Admin role auth (`VE90001`), admin endpoints (`overview`, claim status updates, end giveaway, trigger winner selection) |
| 14 | Entry receipts endpoint (`/api/me/history`), device + IP multi-account burst fraud check (`SUSPICIOUS_ACTIVITY`) and audit risk scoring |
| 15 | Admin dashboard (`/admin`), Entry receipts modal in Navbar wallet, Render deployment config (`render.yaml`), 16 API tests |
| 16 | Password login (scrypt hashes), same error for a wrong ID and a wrong password |
| 17 | Block/unblock members from the admin dashboard; blocked members can't join or claim; actions are audit logged |
| 18 | CSV export of prize claims for fulfilment (admin only, formula-safe), proxy fix so the fraud check sees real visitor IPs on Render, 24 API tests |

### To do
- Connect the real VELOOP login (current accounts are seeded demo accounts)
- Change the seeded demo passwords before any public deploy
- Official VELOOP image assets
- Deploy frontend to Vercel and backend to Render, with MongoDB Atlas

## Run

### Frontend only (mock data)

```
npm install
npm run dev
```

The "Preview" button in the bottom-right switches giveaway status, login, low balance and a fake API error. It only shows in mock mode.

### Full stack (frontend + backend)

Terminal 1, the API with a temporary in-memory database (no MongoDB install needed):

```
cd backend
npm install
npm run dev:memory
```

Use `npm run dev:memory -- --ended` to start with the giveaway ended and VE10025 as an Apple Watch winner.
The first run downloads a MongoDB server binary into `backend/node_modules/.cache`.

Terminal 2, the frontend pointed at the API:

```
npm run dev:api
```

Log in with member ID `VE10025` (normal balance), `VE20001` (low balance), or `VE90001` (admin). The password for all of them is `demo1234`.

With a real MongoDB (Atlas or a local replica set), copy `backend/.env.example` to `backend/.env`, fill it in, then run `npm run seed` and `npm run dev` in `backend`.

### Tests

```
cd backend
npm test
```

API endpoints and error codes are in [backend/README.md](backend/README.md).

## Folder structure

```
src/
  components/   Navbar, Hero, Countdown, Stats, WinnerTicker, PrizeCard, HowItWorks, Faq, Footer,
                JoinBox, Modal, Winners, ClaimForm, Rules, DemoBar, PageState
  pages/        Giveaway, GiveawayDetail, Login, NotFound
  context/      AppContext.jsx (user state), DataContext.jsx (giveaway data, loading, errors)
  services/     api.js (backend calls, mock fallback)
  data/         giveawayData.js
  hooks/        useCountdown.js
  utils/        helpers.js
backend/
  src/          app.js, server.js, models/, controllers/, routes/, middleware/, utils/
  scripts/      seed.js, selectWinners.js, devMemory.js
  tests/        api.test.js
```

Product photo credits are in `public/assets/prizes/CREDITS.md`.
