# DeployTrack

A full-stack **MERN** app for engineering teams to track **services** and the **deployments** they ship across `dev`, `staging` and `production`: who shipped what, when, how long it took, and whether it worked.

> Built for the Frigga Cloud Software Developer Intern technical assessment.

## The problem

Release history usually lives in chat threads and CI logs. When something breaks, nobody can quickly answer *"what changed, and when?"* DeployTrack gives a single, searchable record of every release with an enforced lifecycle and a health dashboard.

## Features

- **Auth**: register / login with JWT, bcrypt-hashed passwords, per-user data isolation
- **Services**: full CRUD, tiers (critical / standard / experimental), repo links; deleting a service cascades to its deployments
- **Deployments**: log a release, then move it through a **validated status lifecycle**
  `pending → in_progress → success → rolled_back` (or `failed`). Illegal jumps return `422`.
  Start/finish timestamps are recorded automatically and duration is computed.
- **Filtering & pagination** by service, environment and status
- **Dashboard**: success rate, totals, status/environment breakdown, 30-day activity chart (pure SVG, no chart library)
- **Validation & errors**: Zod schemas on every endpoint, consistent JSON error shape, friendly UI error banners, empty/loading states

## Tech stack

| Layer | Tech |
|---|---|
| Database | MongoDB + Mongoose |
| API | Node.js, Express 5, Zod, JWT, bcryptjs, helmet, cors, express-rate-limit, morgan |
| Frontend | React 19, React Router, Vite (plain CSS) |
| Tests | Jest + Supertest (+ mongodb-memory-server) |
| CI | GitHub Actions (Mongo service container) |

## Architecture

```
deploytrack/
├── server/
│   ├── src/
│   │   ├── config/        env + DB connection
│   │   ├── models/        User, Service, Deployment (+ state machine)
│   │   ├── validators/    Zod schemas
│   │   ├── middleware/    auth (JWT), validate, errorHandler
│   │   ├── controllers/   auth, service, deployment (+ stats aggregation)
│   │   ├── routes/        route table
│   │   ├── app.js         express app factory (testable)
│   │   └── server.js      boot + graceful shutdown
│   ├── scripts/seed.js    demo data
│   └── tests/             unit (no DB) + integration (real Mongo)
└── client/
    └── src/
        ├── api.js         fetch wrapper, token store, error normalisation
        ├── context/       AuthContext
        ├── components/    Layout, shared UI
        └── pages/         Auth, Dashboard, Services, Deployments
```

Request flow: `route → validate (Zod) → protect (JWT) → controller → Mongoose → errorHandler`.
Key decisions:

- `createApp()` factory so the API can be tested without opening a port.
- Status transitions live in one map in the model; the UI mirrors it but the **server is the source of truth**.
- Every query is scoped by `owner`, so one user can never read or modify another's records (returns 404, not 403, to avoid leaking existence).
- Login returns the same message for unknown email and wrong password (no user enumeration).

## API

All routes are prefixed with `/api`. Resource routes need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` · `/auth/login` | Create account / sign in |
| GET | `/auth/me` | Current user |
| GET/POST | `/services` | List / create |
| GET/PUT/DELETE | `/services/:id` | Read / update / delete (cascades) |
| GET/POST | `/deployments` | List (filters + pagination) / create |
| GET/DELETE | `/deployments/:id` | Read / delete |
| PATCH | `/deployments/:id/status` | Advance lifecycle |
| GET | `/deployments/stats` | Dashboard aggregates |
| GET | `/health` | Liveness |

## Setup

**Prerequisites:** Node 18+ and MongoDB (local, Atlas, or `docker compose up -d mongo`).

```bash
git clone <your-repo-url> && cd deploytrack
npm run install:all
cp server/.env.example server/.env      # set JWT_SECRET
```

## Run

```bash
# terminal 1 - API on :5000
npm run dev:server

# terminal 2 - UI on :5173 (proxies /api to :5000)
npm run dev:client

# optional: load demo data (demo@deploytrack.dev / demopass123)
npm run seed
```

Open http://localhost:5173.

## Testing

```bash
npm test                         # all server tests
npm --prefix server run test:unit          # no database required
npm --prefix server run test:integration   # real MongoDB
```

Integration tests use `MONGODB_URI_TEST` if set, otherwise download and start an in-memory MongoDB on first run.

Covered: registration/login (incl. duplicate email, enumeration safety), auth guard (missing/garbage/forged tokens), validation errors, 404 shape, service CRUD + uniqueness + cross-user isolation, deployment creation rules, the full status state machine, filtering/pagination, stats maths, and cascade delete.

## Known limitations

- No refresh tokens or password reset; JWT is stored in `localStorage` (an httpOnly cookie would be safer for production).
- No roles/teams: each account sees only its own data.
- Deployments are logged manually; there is no CI/CD webhook integration yet.
- No frontend component tests yet (backend is covered; UI was verified manually).
- Dashboard day buckets use UTC.

## Screenshots

<!-- TODO: run `npm run seed`, then add real screenshots/GIF here, e.g. ./docs/dashboard.png -->

## AI development experience: Code0

<!--
TODO (you must fill this in honestly): install the Code0 VS Code extension, use it on
real tasks in this repo, and replace the examples below with what ACTUALLY happened.
The assessment explicitly checks what you independently verified, so be specific.
-->

I used the Code0 VS Code extension while building and reviewing this project. For each task: how it helped, what I verified myself, and the outcome.

### 1. `<task, e.g. Designing the deployment status state machine>`
- **How Code0 helped:** …
- **What I verified independently:** … (e.g. wrote tests for every illegal transition)
- **Outcome:** …

### 2. `<task, e.g. Writing the stats aggregation pipeline>`
- **How Code0 helped:** …
- **What I verified independently:** …
- **Outcome:** …

### 3. `<task, e.g. Debugging a bug>`
- **How Code0 helped:** …
- **What I verified independently:** …
- **Outcome:** …

*(Add up to 5. Suggested real candidates: the auth middleware, the Zod validation layer, the integration test suite, the React deployments table, the error-handling middleware.)*

## License

MIT
