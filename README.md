# DeployTrack

A full-stack **MERN** app for engineering teams to track **services** and the **deployments** they ship across `dev`, `staging` and `production`: who shipped what, when, how long it took, and whether it worked.

> Built for the Frigga Cloud Software Developer Intern technical assessment.

## The problem

Release history usually lives in chat threads and CI logs. When something breaks, nobody can quickly answer *"what changed, and when?"* DeployTrack gives a single record of every release, with an enforced lifecycle and a health dashboard.

## Screenshots

| Dashboard | Services |
|---|---|
| ![Dashboard](docs/dashboard.png) | ![Services](docs/services.png) |

![Deployments](docs/deployments.png)

## Features

- **Auth:** register / login with JWT, bcrypt-hashed passwords, per-user data isolation
- **Services:** full CRUD, tiers (critical / standard / experimental), repo links; deleting a service cascades to its deployments
- **Deployments:** log a release, then move it through a **validated status lifecycle**: `pending → in_progress → success → rolled_back` (or `failed`). Illegal jumps return `422`. Start/finish timestamps are recorded automatically and duration is computed.
- **Filtering and pagination** by service, environment and status
- **Dashboard:** success rate, totals, status/environment breakdown, 30-day activity chart (pure SVG, no chart library)
- **Validation and errors:** Zod schemas on every endpoint, one consistent JSON error shape, friendly UI error banners, empty and loading states

## Tech stack

| Layer | Tech |
|---|---|
| Database | MongoDB + Mongoose |
| API | Node.js, Express 5, Zod, JWT, bcryptjs, helmet, cors, express-rate-limit, morgan |
| Frontend | React 19, React Router, Vite (plain CSS) |
| Tests | Jest + Supertest (23 tests) |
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
│   └── tests/             unit (no DB) + integration (real MongoDB)
└── client/
    └── src/
        ├── api.js         fetch wrapper, token store, error normalisation
        ├── context/       AuthContext
        ├── components/    Layout, shared UI
        └── pages/         Auth, Dashboard, Services, Deployments
```

**Request flow:** `route → validate (Zod) → protect (JWT) → controller → Mongoose → errorHandler`

Key decisions:

- `createApp()` is a factory so the API can be tested without opening a port.
- Status transitions live in one map in the model. The UI mirrors it, but the **server is the source of truth**.
- Every query is scoped by `owner`, so one user can never read or modify another's records (returns 404, not 403, to avoid leaking existence).
- Login returns the same message for an unknown email and a wrong password (no user enumeration).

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

**Prerequisites:** Node 18+ and a MongoDB database (local, Atlas free tier, or `docker compose up -d mongo`).

```bash
git clone https://github.com/viratgnani/deploytrack.git
cd deploytrack
npm run install:all
```

Create `server/.env` (copy `server/.env.example`) and set:

```
NODE_ENV=development
PORT=5000
MONGODB_URI=<your MongoDB connection string>
JWT_SECRET=<any long random string>
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
```

> On Windows PowerShell, if `npm` is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd`.

## Run

```bash
# terminal 1 - API on :5000
npm run dev:server

# terminal 2 - UI on :5173 (proxies /api to :5000)
npm run dev:client

# optional: load demo data (login: demo@deploytrack.dev / demopass123)
npm run seed
```

Open http://localhost:5173.

## Testing

```bash
npm test                                   # all server tests
npm --prefix server run test:unit          # no database required
npm --prefix server run test:integration   # needs MongoDB
```

Integration tests use `MONGODB_URI_TEST` if set (use a dedicated database, because the tests wipe it). Otherwise they try to start an in-memory MongoDB.

Current result: **23 / 23 tests passing** (10 unit, 13 integration).

Covered: registration and login (duplicate email, no user enumeration), auth guard (missing / garbage / forged tokens), validation errors, 404 shape, service CRUD + uniqueness + cross-user isolation, deployment creation rules, the full status state machine, filtering and pagination, stats maths, and cascade delete.

## Known limitations

- No refresh tokens or password reset; the JWT is stored in `localStorage` (an httpOnly cookie would be safer in production).
- No roles or teams: each account sees only its own data.
- Deployments are logged manually; there is no CI/CD webhook integration yet.
- No frontend component tests yet (the backend is covered; the UI was verified manually).
- Dashboard day buckets use UTC.
- The in-memory MongoDB used as a test fallback can fail to launch on some Windows machines; set `MONGODB_URI_TEST` to a real database instead.

## AI development experience: Code0

I used the **Code0 VS Code extension** (Copilot provider) while reviewing, debugging and verifying this project. For each task below: how it helped, what I verified independently, and the outcome.

### 1. Understanding the request flow
- **How Code0 helped:** I asked it to explain how a request flows through the server from route to response. It traced `server.js → app.js` middleware → routes → `protect` (JWT) → `validate` (Zod) → controller → `errorHandler`, with file and line references.
- **What I verified independently:** I opened each file it referenced and confirmed the middleware order and the status codes (401 / 400 / 404 / 422).
- **Outcome:** I can explain the full request lifecycle and the consistent JSON error format.

### 2. Debugging failing integration tests
- **How Code0 helped:** Registration returned 500 with `TypeError: next is not a function` in the User model's `pre('save')` hook. I gave Code0 the error. It explained that async Mongoose hooks no longer receive a `next` callback and suggested returning from the async function instead of calling `next()`.
- **What I verified independently:** I applied the change and reran the full suite: **13 failing tests became 23 / 23 passing**. I also checked that no other hook used the old pattern.
- **Outcome:** Registration, login and every protected route work. The fix is committed ("Fix Mongoose pre-save hook for async middleware").

### 3. Reviewing the deployment status state machine
- **How Code0 helped:** I asked Code0 to review the status transitions in `Deployment.js` and `deploymentController.js` for bugs and edge cases. ✏️ *Write one line here on what it actually said.*
- **What I verified independently:** ✏️ *e.g. "I checked its points against my tests: illegal transitions return 422 and terminal states can't move."*
- **Outcome:** ✏️ *e.g. "No change needed" or "I changed X".*

## License

MIT