<div align="center">

<img src="docs/branding/lifeos-logo-readme-dark.png" alt="LifeOS logo" width="320">

### Plan the week, do the day, see what really happened.

A full-stack planning app for the web, Windows and Android. Designed, built, tested and shipped by one developer.

[![Quality gate](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/ci.yml/badge.svg)](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/ci.yml)
[![CodeQL](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/codeql.yml/badge.svg)](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/codeql.yml)
[![Windows installer](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/desktop-check.yml/badge.svg)](https://github.com/gayashan-indrasankha/LifeOS/actions/workflows/desktop-check.yml)
[![License: CC BY-NC-ND 4.0](https://img.shields.io/badge/license-CC_BY--NC--ND_4.0-lightgrey)](LICENSE)

**[Live app](https://lifeos-gayashan-2026.vercel.app)** · **[Tour](#tour)** · **[Architecture](#architecture)** · **[Hard problems](#hard-problems)** · **[Run it](#run-it)**

</div>

<p align="center">
  <img src="docs/screenshots/hero.webp" alt="The LifeOS dashboard on a computer next to the Today page on a phone" width="900">
</p>

## At a glance

|                |                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **What it is** | Goals, weekly plan, daily focus, habits, journal and job applications in one place, with a monthly review built only from what was recorded |
| **My role**    | Everything: product, UI, data model, backend, security, tests, CI and packaging                                                             |
| **Stack**      | Next.js 16, React 19, TypeScript, PostgreSQL, Drizzle, Better Auth, Zod, Tailwind CSS 4, Vitest, Playwright, Electron, Android              |
| **Size**       | About 24,000 lines of TypeScript, 40 tables, 30 migrations, 75 server actions                                                               |
| **Tests**      | Unit and component tests, 15 database suites on PostgreSQL and PGlite, and browser tests. All run on every pull request                     |
| **Result**     | On a large real account, the Week page went from **6.46 MB to 0.79 MB** of HTML ([how](docs/performance-large-accounts.md))                 |

## Why I built it

Goals, calendars, habit trackers and journals usually live in separate apps, so it is hard to see whether daily work moves a long-term goal. LifeOS connects them:

```mermaid
flowchart LR
    G["Goals and projects"] --> W["Week<br/>give tasks a day"]
    W --> T["Today<br/>up to 3 focus tasks, habits"]
    T --> E["Records<br/>practice, applications, weight"]
    E --> R["Monthly insights"]
    R -->|adjust| G
```

One rule shapes the whole product: **record what happened, never guess.** Numbers come only from saved entries, a day locks once the next day has ended in the user's own time zone, and changing a schedule never rewrites the past.

## Tour

These are screenshots of the running app with sample data.

**Today.** Up to three ranked focus tasks, the habits planned for today, and a lighter mode for hard days.

<img src="docs/screenshots/today.png" alt="The Today page with ranked focus tasks and habits" width="900">

**Week.** Every task gets a day, not a time slot. Repeating and one-time tasks live side by side.

<img src="docs/screenshots/week.png" alt="The Week page with tasks grouped by day" width="900">

**Dashboard.** Habits on fixed days or a number of times per week, with progress that understands each schedule.

<img src="docs/screenshots/dashboard.png" alt="The dashboard with the monthly habit grid and progress charts" width="900">

**Monthly insights.** Tasks, habits, goals and records compared with the month before, and one suggested next step.

<img src="docs/screenshots/review.png" alt="Monthly insights with task and habit trends" width="900">

<details>
<summary><b>More screens:</b> sign-up, goals, projects, career, settings, phone</summary>

|                                                                                                       |                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/landing.png" alt="The public landing page">                                | <img src="docs/screenshots/verify-email.png" alt="Confirming a new account with an emailed code"> |
| <img src="docs/screenshots/goals.png" alt="Tasks grouped by life area">                               | <img src="docs/screenshots/goals-projects.png" alt="Projects with their progress">                |
| <img src="docs/screenshots/evidence-applications.png" alt="Internship applications with their stage"> | <img src="docs/screenshots/evidence-interviews.png" alt="Interview practice log">                 |
| <img src="docs/screenshots/setup-preview.png" alt="Starter plan preview before anything is saved">    | <img src="docs/screenshots/settings.png" alt="Settings with account, security and devices">       |

<p>
  <img src="docs/screenshots/mobile-today.png" alt="Today on a phone" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-dashboard.png" alt="The dashboard on a phone" width="260">
</p>

</details>

## Architecture

One Next.js application serves all three products. Online it uses PostgreSQL. Offline, the Windows and Android apps start the same server next to [PGlite](https://pglite.dev), which is PostgreSQL compiled to WebAssembly, so the migrations, constraints and queries are identical.

```mermaid
flowchart LR
    subgraph Clients
        B["Browser"]
        D["Windows (Electron)"]
        A["Android (WebView)"]
    end
    subgraph Server["Next.js server"]
        P["proxy.ts<br/>login redirect, CSP nonce"]
        RSC["Server Components"]
        SA["Server Actions<br/>session, Zod, rules, transaction"]
        API["Route handlers<br/>auth, backup, live updates"]
        DAL["Data access<br/>always one user"]
    end
    Clients --> P --> RSC & SA & API
    RSC & SA & API --> DAL
    DAL -->|online| PG[("PostgreSQL<br/>Neon")]
    DAL -->|offline| LITE[("PGlite<br/>on the device")]
```

This is what happens when a task becomes one of today's three priorities, even if two tabs do it at the same moment:

```mermaid
sequenceDiagram
    actor U as User
    participant S as Server Action
    participant DB as PostgreSQL
    U->>S: make this task priority 1
    S->>S: user id from the session, form checked with Zod
    S->>DB: BEGIN, lock this user's row
    Note over S,DB: a second save by the same user waits here
    S->>DB: read the task, only if this user owns it
    S->>DB: write the new order
    Note over DB: a unique index allows one task per rank and day
    DB-->>S: COMMIT
    S-->>U: updated pages
```

[docs/architecture.md](docs/architecture.md) explains seven decisions and what each one costs.

## Hard problems

**Schedules that change without changing history.** Moving gym from Monday to Tuesday must not turn last month's Mondays into misses. Each change is stored as a dated revision, and a report uses the revision that was valid on each day ([`habit-month-progress.ts`](lib/analytics/habit-month-progress.ts)).

**Accounts that belong to the right person.** New accounts are confirmed with an emailed code. The code only works together with the password, because otherwise a stranger could register your address and have you activate their password. Codes are stored as an HMAC, limits count for each account and not only for each IP address, and two-step sign-in is optional ([docs/accounts.md](docs/accounts.md)).

**Data that cannot cross accounts.** The user id always comes from the session. Below that, composite foreign keys on `(user_id, id)` make the database itself refuse a row that points to somebody else's goal, project or habit ([`schema.ts`](lib/db/schema.ts)).

**One database engine offline and online.** PGlite handles one connection at a time and its socket library accepts anyone on the computer. The app limits itself to one connection there and puts a password exchange with a new secret at each launch in front of it ([`runtime.cjs`](desktop/runtime.cjs)).

**A page that grew with its data.** One account had 23 tasks with 1,015 checklist items, and every item's form was rendered even when closed. Mounting them only when opened gave these results on the same data:

|                |  Before |       After |
| -------------- | ------: | ----------: |
| Week, HTML     | 6.46 MB | **0.79 MB** |
| Today, HTML    | 1.71 MB | **0.28 MB** |
| Forms on Today |   1,038 |      **23** |

**Migrations that are tested on old data.** The suites build a database at each of 14 older versions, fill it, upgrade it and check that nothing was lost, on PostgreSQL and on PGlite ([`release-upgrade.mjs`](tests/integration/release-upgrade.mjs)). A production build stops if its database is behind, so a forgotten migration cannot take the site down.

## Quality

| Check                              | What it covers                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Unit and component** (Vitest)    | Schedules, progress maths, server actions and the sign-in rules against an in-memory PostgreSQL  |
| **Database** (PostgreSQL + PGlite) | New installs, upgrades from old versions, ownership constraints, simultaneous changes            |
| **Browser** (Playwright)           | Real flows including emailed codes, five screen widths, the minutes after local midnight         |
| **Packaging**                      | The Windows installer is built, started, closed and started again. The Android server is started |
| **Security**                       | CodeQL, dependency audit, a content security policy with a nonce for every response              |

Pull requests run these in parallel, and one summary check reports the result. Before version 1.0.0 I audited the whole project; [the results](docs/production-audit.md) list every gap, its fix and what is still open.

## Run it

You need Node.js 24. Docker is not required.

```bash
git clone https://github.com/gayashan-indrasankha/LifeOS.git
cd LifeOS
npm ci
cp .env.example .env.local   # then set BETTER_AUTH_SECRET
npm run dev:embedded         # http://localhost:3000
```

This starts an embedded database and the app. [CONTRIBUTING.md](CONTRIBUTING.md) covers PostgreSQL and the tests.

| Folder                            | Contents                                                 |
| --------------------------------- | -------------------------------------------------------- |
| `app/`, `components/`             | Pages, API routes and UI                                 |
| `lib/actions/`, `lib/dal/`        | Writes with their business rules, and reads for one user |
| `lib/planning/`, `lib/analytics/` | Pure functions for schedules and progress                |
| `lib/auth/`, `lib/email/`         | Sign-in rules, codes and mail                            |
| `lib/db/`                         | Schema and migrations                                    |
| `desktop/`, `android/`            | Launchers for the packaged apps                          |
| `tests/`                          | Unit, database, browser and packaging tests              |

More: [deployment](docs/deployment.md) · [Windows](docs/desktop.md) · [Android](docs/android.md) · [security](SECURITY.md) · [changelog](CHANGELOG.md)

## Limits

- Offline apps do not sync with the website. Moving data is an export and an import.
- The Windows installer is not code signed, and the offline Android app supports ARM64 devices only.
- Two-step sign-in uses email, not an authenticator app or a passkey.

## About me

I am **Gayashan Indrasankha**. I am looking for a **software engineering internship**, and I am also interested in AI engineering. LifeOS is where I practise owning a product from the first table to the shipped installer. You can reach me on [GitHub](https://github.com/gayashan-indrasankha).

## License

© 2026 Gayashan Indrasankha · [CC BY-NC-ND 4.0](LICENSE)

For commercial use or modified versions, [ask me first](https://github.com/gayashan-indrasankha). Third-party parts keep their own licenses.
