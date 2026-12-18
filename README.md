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
- Admin dashboard: claims, CSV export, block members, end a giveaway, select winners

## Giveaway states

| State | What the visitor sees |
| --- | --- |
| Upcoming | Countdown to opening, "Notify Me" (saved on the device only) |
| Active | Countdown, "Join Now", winners tab says the giveaway is live |
| Ended | "Selecting winners..." reveal, winners, claim button for winners |

In API mode the server clock decides the state.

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

Demo member IDs: `VE10025` (normal), `VE20001` (low balance), `VE90001` (admin), password `demo1234`.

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
  pages/        Giveaway, GiveawayDetail, Earn, Info, Login, Admin, NotFound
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

## Screenshots and live demo

Not added yet. The project is not deployed.

## Before launch

- VELOOP to supply: company name, support contact, privacy retention, final terms and refund policy
- Legal advice on paid-entry draws if VEs, SVEs or Tokens can be bought with money
- Confirm the prize colour and model match the artwork (the iPhone art is purple, the description says Natural Titanium)
- Real VELOOP login and wallet, and no seeded demo accounts
- Email reminders for "Notify Me"
- Deploy frontend, backend and MongoDB Atlas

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

