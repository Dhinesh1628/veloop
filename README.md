# VELOOP Rewards – Giveaway

A giveaway section for VELOOP Rewards: members spend VEs, SVEs or Tokens to enter a draw for devices and gift cards.

> Demo build. The winners, statistics, accounts and legal wording are sample or draft content. See "Before launch".

## Features

- Main page: banner with countdown and prize line-up, statistics, prize cards, how it works, winners, trust, rules, FAQ
- Prize page (`/giveaway/:slug`): fee, balance check, winners and entries, 7-step timeline, terms, about the prize
- "Join Now" only opens the prize page. Joining needs a confirmation there
- One entry per account per giveaway, enforced by a database index
- Current and previous winners with masked IDs, winner claim form with deadline and status
- Ways to earn, Terms, Privacy and Support pages
- Sign up and log in (member ID or email), "keep me signed in", lockout after repeated wrong passwords. Without the backend, accounts stay in the browser and are for demonstration only. New accounts get a demo welcome balance
- Separate admin portal at `/admin` (see below)
- Themed loader with card skeletons, and an empty state when no giveaway is running

## Two portals
**Customer site** (`/`): `/prizes`, `/prizes/:slug`, `/winners`, and for signed in members `/wallet`, `/profile`, `/my-participations`. It shows no admin navigation.

**Admin portal** (`/admin`, sign in at `/admin/login`): its own sidebar layout with Dashboard, Giveaways, Prizes, Participants, Entries, Winners, Claims, Fraud Monitoring, Transactions, Audit Logs and Settings.

- Every `/api/admin/*` route checks the token and the admin role on the server (401 without a valid token, 403 for customers). There is no admin sign-up.
- Giveaways can be saved as drafts, edited and published. Fees, currency, winner counts and the prize list lock once entries are open.
- Winners are drawn, verified, then published; customers see nothing before publishing.
- Claims can be approved, rejected (with a note) or completed. Delivered and rejected claims are final.
- Admin actions are written to an audit log that the app cannot edit or delete.
- With sample data (no backend) the portal only offers the demo controls; record pages need the backend.
- Prize images are set by path or https URL; there is no file upload.

## Giveaway states

| State | What the visitor sees |
| --- | --- |
| Upcoming | Countdown to opening, "Notify Me" (saved on the device only) |
| Active | Countdown, "Join Now", winners tab says the giveaway is live |
| Ended | "Selecting winners..." reveal, winners, claim button for winners |

In API mode the server clock decides the state. An admin schedules the next giveaway (at least 7 days after the current one closes, so winners can claim); it becomes current when its start time arrives, and the old one is then `archived`.

## Winners and claims

The server picks winners at random from recorded entries, up to each prize's winner count, leaving out blocked accounts. Public lists mask member IDs. A winner has 7 days after closing to claim: an address for devices, an email for gift cards and vouchers. A claim moves through submitted, processing and delivered. After 7 days it shows as expired.

## Stack

React 19, Vite, React Router, Bootstrap 5, CSS Modules, lucide-react. Backend: Node, Express, MongoDB with Mongoose, JWT, Helmet, rate limiting.

## Install and run

Frontend only, with sample data:

```
npm install
npm run dev
```

The "Preview" button (bottom right) switches giveaway state, login, low balance, expired claim and a fake API error. It only shows in this mode.

Full stack, with a temporary in-memory database:

```
cd backend
npm install
npm run dev:memory        # add -- --ended to start with results out
```

```
npm run dev:api           # second terminal, project root
```

Demo member IDs (both modes): `VE10025` (normal), `VE20001` (low balance), password `demo1234`.

Admin account: `VE90001`, same demo password, signs in at `/admin/login`. It manages giveaways and cannot enter them. Change this password before any real use.

With a real MongoDB (Atlas or a replica set), copy `backend/.env.example` to `backend/.env`, then run `npm run seed` and `npm run dev` in `backend`. The one-entry index changed from per prize to per giveaway: an existing database needs its `participations` indexes rebuilt (the seed script does this but erases data).

## Build, lint and test

```
npm run lint
npm run build
cd backend && npm test
```

## Folder structure and components

```
src/
  components/   Navbar, Hero, Stats, WinnerTicker, PrizeCard, JoinBox, Countdown, HowItWorks,
                Winners, ClaimForm, Trust, Rules, Faq, Footer, Modal, NotifyButton, PageState, DemoBar
  pages/        Giveaway, GiveawayDetail, Account, Earn, Info, Login, NotFound
  admin/        Admin portal layout and pages (loaded only for /admin)
  context/      AppContext (user and entries), DataContext (giveaway data, loading, errors)
  services/     api.js (backend calls, mock fallback when no API is configured)
  data/         giveawayData.js (sample data), content.js (page copy)
  hooks/ utils/
backend/
  src/          models, controllers, routes, middleware, utils
  scripts/      seed, selectWinners, devMemory
  tests/
```

`JoinBox` holds the whole join flow and exports `CardAction`, the link used on cards.

## Sample data

`src/data/giveawayData.js` holds the giveaway, prizes (fee, currency, winner count, type), winners, rules and FAQ. The backend seed imports the same prize list. Prize behaviour comes from these fields, not from prize names.

## Backend integration

Set `VITE_API_URL` to the backend address. Endpoints, request and response shapes and error codes are in [backend/README.md](backend/README.md). The fee, currency, balance, state and winners all come from the server.

## Responsive behaviour and animation

Checked at 320, 768, 1024, 1440 and 1920px. Statistics go to two columns and the banner line-up to a 2 x 2 grid on phones. Animations: loader, banner pointer depth, winner slider (pauses on hover), winner reveal, success tick. Reduced-motion settings are respected.

## Architecture

Browser (React) → REST API (Express) → MongoDB. The API decides fees, currency, balances, status and winners; the browser only displays them. Database models: `User` (with a demo wallet), `Giveaway` (prizes embedded), `Participation`, `EntryTransaction`, `Winner`, `PrizeClaim`, `FraudEvent`, `AuditLog`.

## Participation, wallet and fraud protection

A join checks login, status, prize, existing entry and risk, then deducts the fee, writes the transaction (with balance before and after) and the entry in one MongoDB transaction. A unique index allows one entry per member per giveaway, and an idempotency key makes retries safe.

Risk scores are classed LOW (0–29), MEDIUM (30–59), HIGH (60–79) and CRITICAL (80–100). Only CRITICAL is blocked; MEDIUM and above is recorded as a fraud event. An account less than a day old adds 15 and a block in the last 30 days adds 25. A shared IP alone does not block a member. Device identifiers are stored only as keyed hashes.

## Environment variables

| Where | Name | Purpose |
| --- | --- | --- |
| backend | `MONGO_URI` | MongoDB replica set or Atlas |
| backend | `JWT_SECRET` | signs login tokens |
| backend | `CLIENT_URL` | allowed frontend origins |
| backend | `TRUST_PROXY` | `1` behind Render |
| backend | `PORT`, `DNS_SERVERS` | optional |
| frontend | `VITE_API_URL` | backend address; empty means sample data |

## Deployment

Frontend and backend are two Vercel projects from this repo (the backend one has root directory `backend` and needs `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` and `TRUST_PROXY=1`), with MongoDB Atlas. `.env.production` holds the backend's public address. `npm run seed` erases the database before filling it; set `ADMIN_PASSWORD` when seeding a deployed database. `render.yaml` remains as an alternative host for the backend.

## Known limitations

- The login and wallet are stand-ins; the VELOOP ones are not connected
- On Vercel, rate limits are counted per server instance, and the first request after a quiet spell can take several seconds
- Fraud checks use device, IP, request timing, account age and past blocks; the thresholds are untuned
- No entry reversal screen, and no email notifications
- The logo is a generated placeholder, not an official VELOOP asset

## Screenshots and live demo

Live demo: https://veloop-chi.vercel.app/ (backend: https://veloop-api.vercel.app/api/health). Customer accounts `VE10025` and `VE20001` use `demo1234`; the deployed admin account has its own password.

The screenshots were taken before the deployment and the separate portals, some with sample data.

### Desktop

![Desktop](screenshots/desktop.jpg)

### Tablet

![Tablet](screenshots/tablet.jpg)

### Mobile

![Mobile](screenshots/mobile.jpg)

### Active giveaway

![Active giveaway](screenshots/active-giveaway.jpg)

### Ended giveaway

![Ended giveaway](screenshots/ended-giveaway.jpg)

### Upcoming giveaway

![Upcoming giveaway](screenshots/upcoming-giveaway.jpg)

### Winners tab

![Winners tab](screenshots/winners-tab.jpg)

### Previous winners

![Previous winners](screenshots/previous-winners.jpg)

### Winner claim form

![Winner claim form](screenshots/winner-claim-modal.jpg)

### Gift card claim form

![Gift card claim form](screenshots/gift-card-claim-modal.jpg)

### Non-winner

![Non-winner](screenshots/non-winner.jpg)

### Individual prize page

![Individual prize page](screenshots/individual-page.jpg)

### Prize page on a phone

![Prize page on a phone](screenshots/mobile-individual-page.jpg)

### Participation confirmation

![Participation confirmation](screenshots/confirm-participation.jpg)

### Successful participation

![Successful participation](screenshots/participation-success.jpg)

### Insufficient balance

![Insufficient balance](screenshots/insufficient-balance.jpg)

### Claim submitted

![Claim submitted](screenshots/claim-submitted.jpg)

## Before launch

- VELOOP to supply: company name, support contact, privacy retention, final terms and refund policy
- Legal advice on paid-entry draws if VEs, SVEs or Tokens can be bought with money
- Confirm the prize colour and model match the artwork (the iPhone art is purple, the description says Natural Titanium)
- Real VELOOP login and wallet, and no seeded demo accounts
- Email reminders for "Notify Me"

## Progress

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
| Final | Scheduling the next giveaway, empty state, card skeletons, archived status, previous-winners fix, screenshots, 43 API tests |
| Portals | Separate customer and admin portals, draft and publish, winner verification, claim review, fraud review, 54 API tests |
