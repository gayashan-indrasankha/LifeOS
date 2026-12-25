# Architecture

One Next.js application serves the website, the Windows app, and the Android app. This page explains the main parts and the decisions behind them.

## Parts

| Part                              | Responsibility                                                                                                                    |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `proxy.ts`                        | Sends visitors without a session cookie to the login page, which is not a security boundary, and sets the content security policy |
| `app/`                            | Pages (React Server Components) and route handlers                                                                                |
| `lib/actions/`                    | Server Actions: check the session, validate input, apply business rules, save                                                     |
| `lib/dal/`                        | Reads, always limited to one user                                                                                                 |
| `lib/planning/`, `lib/analytics/` | Pure functions for recurrence, workload, and progress                                                                             |
| `lib/db/`                         | Drizzle schema, connection, and migrations                                                                                        |
| `desktop/`, `android/`            | Launchers that start the same server next to an embedded database                                                                 |

A write goes through a Server Action, which takes the user id from the session, validates the form with Zod, and saves inside a transaction. Composite foreign keys on `(user_id, id)` make the database refuse a row that points to another user's data.

## Decisions

### 1. PostgreSQL everywhere, embedded with PGlite offline

The offline apps need a local database. SQLite would have meant a second schema and second set of queries. PGlite is PostgreSQL compiled to WebAssembly, so the same migrations, constraints, and SQL run in all three products.

The cost: it is larger, and it cannot interleave several connections. The app therefore uses one connection when `LIFEOS_EMBEDDED_DB=1`.

### 2. Schedules are stored as dated revisions

Changing a habit from Monday to Tuesday must not turn last month's Mondays into mistakes. Each change adds a revision with a start date, and a report uses the revision that was valid on each day. Queries are more complex, but history never changes by accident.

### 3. A lock per user for schedule changes

Two tabs could each find a time slot free and both take it. Changes to a schedule first take a PostgreSQL advisory lock for that user, then check for overlaps again. Other users are not slowed down.

### 4. Migrations are applied by hand, and the build checks them

Running migrations inside the build would let a preview or a failed build change production data. Instead they are applied before the merge, and a production build stops when the database is behind. A forgotten migration then delays a release instead of breaking the site. See [deployment.md](deployment.md).

### 5. Email codes only where email exists

The hosted site confirms accounts by email. The offline apps have no mail provider and one user, so the same code runs there with verification off. The switch is whether email can be sent, not a separate build.

### 6. A password for the embedded database

Any program on a computer can reach a local port, and the PGlite socket library accepts every connection. `desktop/runtime.cjs` adds the standard PostgreSQL password exchange in front of it, with a new random password at each launch. It extends an internal method of the library, so the app refuses to start if that method disappears, and `tests/integration/embedded-access.mjs` checks that wrong passwords are refused.

### 7. Live updates share one connection

Database triggers announce changes with `NOTIFY`. Each server process listens on one connection and passes events to the open Android streams, instead of one connection per phone. The website refreshes once a minute and on focus, which is enough for it.
