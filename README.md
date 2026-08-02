<div align="center">

# 🩺 IRHLMS
### Integrated Recovery, Health & Learning Management System

**A full-stack student wellness platform that unifies injury recovery, physiotherapy, medical records, therapy scheduling, and academic tracking into one gamified dashboard.**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Passport.js](https://img.shields.io/badge/Auth-Passport.js-34E27A?logo=passport&logoColor=white)](http://www.passportjs.org/)
[![Chart.js](https://img.shields.io/badge/Charts-Chart.js-FF6384?logo=chart.js&logoColor=white)](https://www.chartjs.org/)
[![Vanilla JS](https://img.shields.io/badge/Frontend-Vanilla%20JS%20(ESM)-F7DF1E?logo=javascript&logoColor=black)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](#-license)
[![Last Commit](https://img.shields.io/github/last-commit/Nxt-dev729/Software_Project)](https://github.com/Nxt-dev729/Software_Project/commits/main)
[![Repo Size](https://img.shields.io/github/repo-size/Nxt-dev729/Software_Project)](https://github.com/Nxt-dev729/Software_Project)
[![Open Issues](https://img.shields.io/github/issues/Nxt-dev729/Software_Project)](https://github.com/Nxt-dev729/Software_Project/issues)

</div>

> **Note on naming:** the codebase itself refers to the project internally as `IRHLMS` (see the server boot log in `Backend/server.js` and the `irhlms_sid` session cookie name). The expanded name above is a documentation-friendly reconstruction of that acronym based on the features actually implemented — feel free to rename it in your own fork.

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Architecture & System Flow](#-architecture--system-flow)
- [Project Structure](#-project-structure)
- [Quick Start / Installation](#-quick-start--installation)
- [Environment Configuration](#-environment-configuration)
- [Running in Claude Code / Cloud Code Environments](#-running-in-claude-code--cloud-code-environments)
- [API Reference](#-api-reference)
- [Data Model](#-data-model)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🧭 Overview

**IRHLMS** is a self-hosted web application built for students who are simultaneously managing **injury recovery, physiotherapy, medical care, mental/physical habits, and academics** — and need one place to track all of it instead of five different apps and a notebook.

The problem it solves: recovery and academic progress usually get tracked in disconnected tools (a physio's paper sheet, a to-do app, a symptom diary, a course tracker), which makes it hard to see the whole picture or stay motivated during a long recovery period. IRHLMS solves this by combining:

- A single **authenticated profile** per student (email/password *or* Google OAuth),
- **Per-user, file-based data isolation** (each account gets its own private data folder — no shared database required),
- A **gamification layer** (points, streaks, levels, badges) that turns recovery/study habits into a game, and
- A **unified dashboard** that pulls live analytics across every module.

**Typical use cases**
- A student recovering from an injury logging daily physiotherapy exercises and recovery milestones.
- Tracking medical records/prescriptions and booking/confirming therapy sessions with a doctor.
- Managing coursework (courses, assignments, study sessions with a built-in Pomodoro timer) alongside recovery.
- Building consistency through a habit tracker with a GitHub-style heatmap and an achievements/badge system.

---

## ✨ Key Features

#### 🔐 Authentication & Sessions
- Dual login flow: **email + password** (scrypt-hashed, salted) and **Google OAuth 2.0** via Passport.js
- Server-side sessions (`express-session`) with HTTP-only cookies — no JWTs, no client-stored tokens
- Automatic **legacy-user migration**: older single-file user records are transparently upgraded into the per-profile folder format the first time they're accessed
- Route-level `requireAuth` middleware guarding every `/api/*` route except `/api/auth/*`
- A legacy standalone auth micro-app (`Auth/`) with its own EJS view, in-memory demo store, and Google strategy — kept in the repo as the original prototype

#### 🗄️ Backend / Data Layer
- **Zero external database** — a custom JSON file data store (`Backend/utils/dataStore.js`) reads/writes per-user JSON documents on disk
- Each user gets an isolated `profile<N>/` folder (`profile.json`, `habits.json`, `physio.json`, `recovery.json`, `learning.json`, `medical.json`, `therapy.json`, `notifications.json`, `feedback.json`)
- `AsyncLocalStorage`-based **request context** so the data layer automatically scopes reads/writes to the currently logged-in user without threading `userId` through every function call
- Centralized `AppError` + `sendOk` response helpers for consistent `{ success, ... }` JSON envelopes
- Timezone-aware date utilities (`Intl.DateTimeFormat`) for streaks, weekday keys, and local timestamps

#### 🖥️ Frontend
- **Framework-free SPA**: hand-rolled hash-less client-side router that toggles `.page` sections — no React/Vue/build step required
- Lightweight pub/sub **state store** (`Store` class) with `structuredClone`-based immutable updates and per-key subscriptions
- Reusable UI components: sidebar, navbar, modal, toast notifications, notification panel, gradient headers, stat cards, milestone tracker, habit heatmap, Pomodoro timer, and Chart.js-powered charts
- Dark/light **theme manager** and a single `services/api.js` fetch wrapper with automatic route-fallback retries

#### 🧩 Feature Modules (one per domain)
| Module | What it does |
|---|---|
| **Dashboard** | Aggregated analytics across every module in one glance |
| **Recovery Tracker** | Milestones + quantitative recovery metrics |
| **Physiotherapy** | Exercise library, daily/weekly completion logging, week history |
| **Learning Hub** | Courses, assignments (with activity log), study-session logging |
| **Habit Manager** | Categorized habits (medical/physical/mental/academic/other) with streaks + heatmap |
| **Medical Records** | CRUD for records and structured medical info |
| **Therapy Sessions** | Doctor directory, booking, confirmation, rescheduling, session notes |
| **Achievements** | Badge unlocks, point totals, levels, progress-to-next-level |
| **Feedback** | Rating + categorized feedback submissions |
| **Settings** | Profile editing and notification preferences |

#### 🎮 Gamification Engine
- 10 predefined badges (`Backend`-independent, computed client-side in `utilities/gamification.js`) spanning login streaks, physio milestones, course/record/feedback counts
- Point totals, **level system** (200 pts/level), and "next badge" progress computed live from the store's current state

---

## 🛠️ Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Runtime** | Node.js (18+ recommended) | No transpiler/bundler in the pipeline |
| **Web Framework** | Express.js | Powers both `Backend/` (main app) and the legacy `Auth/` micro-app |
| **Authentication** | Passport.js + `passport-google-oauth2` | Google OAuth strategy; custom scrypt password hashing (`crypto` built-in) |
| **Sessions** | `express-session` | Server-side session store, HTTP-only cookies |
| **Config** | `dotenv` | Loads `.env` (Backend also has a hand-rolled fallback env parser) |
| **Data Storage** | Flat-file **JSON documents** | Custom store in `Backend/utils/dataStore.js` — no SQL/NoSQL server required |
| **Frontend** | Vanilla JavaScript (ES Modules) | No framework, no build step, served as static files |
| **Charts** | Chart.js 4.x (via CDN) | Used for dashboard/recovery visualizations |
| **Styling** | Hand-written CSS + CSS variables | `variables.css`, `global.css`, `layout.css`, `components.css` |
| **Fonts** | Google Fonts — Fraunces & DM Sans | Loaded via `<link>` preconnect |
| **TLS (legacy Auth app)** | Node `https` + local `.pfx` certificate | Optional HTTPS w/ HTTP→HTTPS redirect server |
| **Concurrency Utility** | `async_hooks` (`AsyncLocalStorage`) | Per-request user context propagation |

> ⚠️ **No `package.json` is currently committed to this repository.** The dependency list above was reverse-engineered by scanning every `require(...)` call in the codebase. See [Quick Start](#-quick-start--installation) for how to bootstrap one.

---

## 🏗️ Architecture & System Flow

```
                                   ┌────────────────────────────┐
                                   │        Browser (SPA)       │
                                   │  Frontent/index.html        │
                                   │  ├─ scripts/main.js (router) │
                                   │  ├─ utilities/store.js       │
                                   │  ├─ services/api.js  ────────┼──── fetch('/api/...')
                                   │  └─ pages/* + components/*   │
                                   └───────────────┬─────────────┘
                                                   │ HTTP(S)
                                                   ▼
                          ┌───────────────────────────────────────────────┐
                          │            Backend/app.js (Express)           │
                          │                                               │
                          │  corsMiddleware → json/urlencoded parsers     │
                          │  → express-session → passport.session()       │
                          │  → attachUser  → runWithRequestContext(user)  │
                          │                                               │
                          │  ┌─────────────┐   ┌───────────────────────┐ │
                          │  │ Public paths │   │  /api  (requireAuth)  │ │
                          │  │ /login       │   │  ┌─────────────────┐ │ │
                          │  │ /signup      │   │  │ auth             │ │ │
                          │  │ /auth/google │   │  │ bootstrap        │ │ │
                          │  │ /success     │   │  │ dashboard        │ │ │
                          │  │ /failure     │   │  │ achievements     │ │ │
                          │  │ /logout      │   │  │ settings         │ │ │
                          │  └─────────────┘   │  │ habits           │ │ │
                          │                     │  │ physio           │ │ │
                          │  Static assets:     │  │ learning         │ │ │
                          │   authDir (css/js/  │  │ medical          │ │ │
                          │   svg from Auth/)   │  │ therapy          │ │ │
                          │   frontendDir       │  │ feedback         │ │ │
                          │   (Frontent/)       │  │ recovery         │ │ │
                          │                     │  └─────────────────┘ │ │
                          │  Auth-guard → SPA catch-all → index.html    │ │
                          └───────────────────────┬───────────────────────┘
                                                   │
                                                   ▼
                          ┌───────────────────────────────────────────────┐
                          │      Backend/utils/dataStore.js (file I/O)    │
                          │  Scoped by AsyncLocalStorage request context  │
                          │                                               │
                          │  DATA_DIR/                                    │
                          │   ├─ profile1/  → profile.json, habits.json,  │
                          │   │               physio.json, recovery.json, │
                          │   │               learning.json, medical.json,│
                          │   │               therapy.json,               │
                          │   │               notifications.json,         │
                          │   │               feedback.json, user.json    │
                          │   ├─ profile2/  → ...                         │
                          │   └─ (legacy) users.json / user-data.json     │
                          └───────────────────────────────────────────────┘
```

**Request lifecycle in one line:** Browser hits `/api/...` → CORS + session/passport middleware attach the user → `requireAuth` blocks anonymous requests → the matched controller calls `readJson`/`writeJson` → the data store resolves the *current user's* profile folder via the async-local request context → JSON is read/written on disk → a `{ success, ... }` envelope is returned to the SPA, which updates the in-memory `Store` and re-renders.

---

## 📁 Project Structure

```
Software_Project/
├── Auth/                        # Legacy standalone auth prototype (EJS + in-memory users)
│   ├── controllers/userController.js
│   ├── routes/userRoute.js
│   ├── views/auth.ejs
│   ├── certs/localhost-dev.pfx  # Local dev TLS cert (do NOT reuse in production)
│   ├── login.html / signup.html
│   ├── script.js / style.css
│   └── index.js                 # Standalone entry point (separate from Backend/)
│
├── Backend/                     # Main Express application (the real server)
│   ├── app.js                   # Middleware pipeline, routing, static serving, SPA catch-all
│   ├── server.js                # process entry point → app.listen(config.PORT)
│   ├── passport.js              # Google OAuth strategy wiring
│   ├── controllers/             # One controller per feature domain (see API Reference)
│   ├── routes/                  # One router per feature domain, mounted in routes/index.js
│   ├── middleware/               # auth.js (attachUser/requireAuth), cors.js, errorHandler.js
│   └── utils/
│       ├── env.js               # Config loader + hand-rolled .env fallback parser
│       ├── dataStore.js         # Per-user scoped JSON read/write
│       ├── userStore.js         # User CRUD, profile-folder allocation, legacy migration
│       ├── auth.js              # scrypt password hashing/verification
│       ├── analytics.js         # Dashboard/achievements calculations
│       ├── habitsState.js       # Habit heatmap sync logic
│       ├── dateTime.js          # Timezone-aware date helpers
│       └── requestContext.js    # AsyncLocalStorage user-scoping
│
├── Database/                    # Seed / default JSON documents
│   ├── profile.json, habits.json, physio.json, recovery.json
│   ├── learning.json, medical.json, therapy.json
│   ├── notifications.json, feedback.json
│
├── Frontent/                    # Static SPA frontend (note: folder name as committed)
│   ├── index.html               # Single-page shell, all `.page` sections + Chart.js CDN tag
│   ├── scripts/main.js           # Boots router/store/pages, calls api.bootstrap()
│   ├── services/api.js           # Fetch wrapper for every backend endpoint
│   ├── utilities/                # router.js, store.js, theme.js, toast.js, auth.js,
│   │                              # gamification.js, notification-feed.js
│   ├── components/                # sidebar, navbar, modal, chart, stat-card, milestone,
│   │                              # pomodoro, habit-heatmap, notification-panel, gradient-header
│   ├── pages/                    # dashboard, recovery, physio, learning, habits, medical,
│   │                              # therapy, achievements, feedback, settings
│   └── styles/                   # variables.css, global.css, layout.css, components.css
│
└── README.md                    # You are here
```

---

## 🚀 Quick Start / Installation

> This repo does not currently ship a `package.json`, lockfile, or `.gitignore`. The steps below bootstrap those for you from the dependencies actually detected in the source.

### 1. Clone the repository
```bash
git clone https://github.com/Nxt-dev729/Software_Project.git
cd Software_Project
```

### 2. Initialize a package manifest and install dependencies
```bash
cd Backend
npm init -y
npm install express express-session passport passport-google-oauth2 dotenv
```

If you also intend to run the legacy standalone `Auth/` prototype, repeat inside `Auth/` as well (it additionally renders EJS views):
```bash
cd ../Auth
npm init -y
npm install express express-session passport passport-google-oauth2 dotenv ejs
```

### 3. Configure environment variables
```bash
cd ../Backend
cp .env.example .env
```
Then fill in the values described in the [Environment Configuration](#-environment-configuration) table below.

### 4. Run the app
```bash
node server.js
# or, with auto-reload during development:
npx nodemon server.js
```

The server logs:
```
IRHLMS server running on http://localhost:5000
```

Open **`http://localhost:<PORT>`** in your browser. You'll be redirected to `/login` until you sign up or sign in with Google.

> **First run tip:** the app auto-creates `Backend/xyz-copy/` (or whatever `DATA_DIR` resolves to) the first time a user signs up, along with a `profile1/` folder holding that user's JSON documents — no manual DB seeding required.

---

## ⚙️ Environment Configuration

Backend environment variables (`Backend/.env`, based on the committed `Backend/.env.example`):

| Variable | Required | Default (if unset) | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | Standard Node environment flag |
| `PORT` | Yes | `5000` | Port the Express server listens on |
| `FRONTEND_URL` | No | *(empty)* | Allowed CORS origin for cross-origin frontend deployments |
| `TIMEZONE` | No | System timezone (falls back to `Asia/Kolkata`) | IANA timezone used for streaks/date-keys/local timestamps |
| `DATA_DIR` | No | `<project-root>/xyz-copy` | Directory where per-user JSON profile folders are stored |
| `DB_URI` | No | *(empty)* | Reserved for a future real database connection (currently unused by the JSON store) |
| `API_KEYS` | No | *(empty)* | Reserved for third-party API integrations |
| `JWT_SECRET` | No | *(unused — sessions are used instead of JWTs)* | Present in `.env.example` but not referenced in current auth logic |
| `SESSION_SECRET` | **Yes (prod)** | `change-me-session-secret` | Secret used to sign the session cookie — change in production |
| `SESSION_COOKIE_NAME` | No | `irhlms_sid` | Name of the session cookie |
| `SESSION_TTL_MS` | No | `604800000` (7 days) | Session cookie max age in milliseconds |
| `COOKIE_SECURE` | No | `false` | Set `true` behind HTTPS to mark the session cookie `Secure` |
| `GOOGLE_CLIENT_ID` | Only for Google login | *(empty)* | OAuth 2.0 Client ID from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Only for Google login | *(empty)* | OAuth 2.0 Client Secret |
| `GOOGLE_CALLBACK_URL` | Only for Google login | *(empty)* | OAuth callback URL, e.g. `http://localhost:5000/auth/google/callback` |

Legacy `Auth/` micro-app additionally reads:

| Variable | Description |
|---|---|
| `HOST` | Hostname to bind (default `localhost`) |
| `BASE_URL` | Full base URL used to build the OAuth callback |
| `ENABLE_HTTPS` | Set `false` to run plain HTTP instead of HTTPS with the bundled `.pfx` cert |
| `ENABLE_HTTP_REDIRECT` | Set `false` to disable the HTTP→HTTPS redirect helper server |
| `HTTP_REDIRECT_PORT` | Port for the plain-HTTP redirect listener |
| `SSL_PFX_PATH` | Path to the `.pfx` certificate (defaults to `./certs/localhost-dev.pfx`) |
| `SSL_PFX_PASSPHRASE` | Passphrase for the `.pfx` certificate |
| `CLIENT_ID` / `CLIENT_SECRET` | Google OAuth credentials for this standalone app |

> 🔒 **Security:** `Auth/.env` and `Backend/.env` currently exist *inside the cloned repo*. Treat any real secrets in them as compromised, rotate them, and add `.env` to a `.gitignore` (none exists yet) before pushing further changes.

---

## ☁️ Running in Claude Code / Cloud Code Environments

For agentic or cloud dev-container setups (e.g. Claude Code, Google Cloud Code, GitHub Codespaces):

1. **Open the repo root** as the workspace folder.
2. Since there's no root `package.json`, add one so the environment's dependency graph and terminal tooling can detect the project:
   ```bash
   cd Backend && npm init -y && npm pkg set scripts.start="node server.js" scripts.dev="nodemon server.js"
   npm install express express-session passport passport-google-oauth2 dotenv
   ```
3. Forward/expose **port 5000** (or your configured `PORT`) so the container's preview URL reaches the Express server.
4. Create `Backend/.env` from `Backend/.env.example` and set at minimum `PORT` and `SESSION_SECRET`; add Google OAuth credentials only if you need that login path.
5. Start the server with the built-in run/debug task or:
   ```bash
   npm run dev
   ```
6. If the environment provisions its own reverse-proxy TLS, you generally do **not** need the legacy `Auth/` app's local `.pfx` certificate — that's only relevant if you run `Auth/index.js` standalone with `ENABLE_HTTPS=true`.

---

## 📡 API Reference

All endpoints are mounted under `/api` and (except `/api/auth/*`) require an active session — call one of the login endpoints first. Every response follows the shape `{ "success": true|false, ... }`.

### Authentication — `/api/auth`
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/auth/check-user` | Check whether an email/username is already registered |
| `GET` | `/api/auth/session` | Get the current session's authentication state |
| `POST` | `/api/auth/signup` | Create an account (`email`, `password`, `confirmPassword`, profile fields) |
| `POST` | `/api/auth/login` | Log in with email + password |
| `POST` | `/api/auth/logout` | Destroy the current session |
| `GET` | `/api/auth/google` | Start Google OAuth flow |
| `GET` | `/api/auth/google/callback` | Google OAuth callback (creates/links the account) |

### Core data endpoints (all require auth)
| Domain | Endpoint(s) |
|---|---|
| **Bootstrap** | `GET /api/bootstrap` — everything the SPA needs on first load in one call |
| **Dashboard** | `GET /api/dashboard` — computed analytics across all modules |
| **Achievements** | `GET /api/achievements` — badge/points/level state |
| **Settings** | `GET /api/settings` · `PATCH /api/settings/profile` · `PATCH /api/settings/notifications` |
| **Habits** | `GET /api/habits` · `POST /api/habits` · `PATCH /api/habits/:id/toggle` · `DELETE /api/habits/:id` |
| **Physio** | `GET /api/physio` · `POST /api/physio/exercises` · `PATCH /api/physio/exercises/:id/toggle` · `DELETE /api/physio/exercises/:id` |
| **Learning** | `GET /api/learning` · `POST /api/learning/courses` · `PATCH /api/learning/courses/:id` · `DELETE /api/learning/courses/:id` · `POST /api/learning/assignments` · `PATCH /api/learning/assignments/:id/toggle` · `DELETE /api/learning/assignments/:id` · `DELETE /api/learning/assignment-activity` · `POST /api/learning/study-log` · `DELETE /api/learning/study-log` |
| **Medical** | `GET /api/medical` · `POST /api/medical/records` · `PATCH`/`PUT /api/medical/records/:id` · `DELETE /api/medical/records/:id` · `POST /api/medical/info` · `PATCH /api/medical/info/:id` · `DELETE /api/medical/info/:id` |
| **Therapy** | `GET /api/therapy` · `POST /api/therapy/doctors` · `POST /api/therapy/doctors/:id/book` · `PATCH /api/therapy/sessions/:id/confirm` · `PATCH /api/therapy/sessions/:id/notes` · `PATCH /api/therapy/sessions/:id/reschedule` · `DELETE /api/therapy/sessions/:id` |
| **Recovery** | `GET /api/recovery` · `POST /api/recovery/milestones` · `PATCH /api/recovery/milestones/:id` · `DELETE /api/recovery/milestones/:id` · `POST /api/recovery/metrics` · `PATCH /api/recovery/metrics/:id` · `DELETE /api/recovery/metrics/:id` |
| **Feedback** | `GET /api/feedback` · `POST /api/feedback` · `DELETE /api/feedback/:id` |

### Example: sign up, then create a habit
```bash
# 1. Sign up (cookie jar keeps the session)
curl -c cookies.txt -X POST http://localhost:5000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"student@example.com","password":"SecurePass123","confirmPassword":"SecurePass123","fullName":"Jane Doe"}'

# 2. Create a physical-category habit
curl -b cookies.txt -X POST http://localhost:5000/api/habits \
  -H "Content-Type: application/json" \
  -d '{"title":"20-minute mobility routine","category":"physical"}'

# 3. Toggle it complete for today
curl -b cookies.txt -X PATCH http://localhost:5000/api/habits/<habit-id>/toggle
```

---

## 🗃️ Data Model

Each authenticated user is allocated a `profile<N>/` directory under `DATA_DIR`, seeded from `Database/*.json`, containing:

| File | Shape (top-level keys) |
|---|---|
| `profile.json` | `fullName, studentId, program, institute, recoveryWeek` |
| `notifications.json` | `physioReminders, habitReminders, streakAlerts` |
| `habits.json` | `habits: { medical, physical, mental, academic, other }`, `heatmap: { weeks, columns, data }` |
| `physio.json` | `exercises, weeklyLog { mon..sun }, weekHistory, activeWeek` |
| `recovery.json` | `milestones, metrics` |
| `learning.json` | `courses, assignments, assignmentActivity, studyLog` |
| `medical.json` | `medicalRecords, medicalInfo { records, updatedAt }` |
| `therapy.json` | `completedTotal, sessions, doctors` |
| `feedback.json` | `rating, category, type, anonymous, submissions` |
| `user.json` | `id, email, passwordHash, googleId, authProviders, createdAt, updatedAt, lastLoginAt, profileFolder` |

Scoped writes automatically stamp an `_meta.updatedAtLocal` / `updatedDateLabel` / `updatedTimeLabel` block using the configured `TIMEZONE`.

---

## 🤝 Contributing

Contributions are welcome! Since this project currently has no CI, linting config, or contribution templates, a simple workflow is suggested:

1. **Fork** the repository and create your branch: `git checkout -b feature/my-feature`
2. Add a `package.json` (or use the one you initialized locally) and keep dependency changes minimal and explicit
3. Follow the existing code style: CommonJS in `Backend/`/`Auth/`, ES Modules in `Frontent/`
4. Test your changes manually against the endpoints in the [API Reference](#-api-reference)
5. **Commit** with a clear message: `git commit -m "Add: short description"`
6. **Push** and open a **Pull Request** describing what changed and why

Good first contributions: adding a root `package.json`/lockfile, a `.gitignore` for `.env` and `node_modules`, automated tests, and a CI workflow.

---

## 📄 License

This project does not currently include a license file. Consider adding one — the badge above assumes **MIT** as a placeholder:

```
MIT License

Copyright (c) 2026 Nxt-dev729

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```

Replace this section with your actual chosen license before distributing.

---

<div align="center">

Made with 🩹 for students juggling recovery, therapy, and coursework at the same time.

</div>