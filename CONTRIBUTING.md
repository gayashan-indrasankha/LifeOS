# Contributing

## Set up

You need Node.js 24.

```bash
npm ci
cp .env.example .env.local   # then set BETTER_AUTH_SECRET
npm run dev:embedded         # http://localhost:3000, no Docker needed
```

`dev:embedded` starts a local database and the development server together. To use PostgreSQL instead, run `docker compose up -d postgres`, `npm run db:migrate`, and `npm run dev`.

## Check a change

| Command                    | What it runs                                                         |
| -------------------------- | -------------------------------------------------------------------- |
| `npm run check`            | Types, lint, format, and unit tests. Run it before every push        |
| `npm run test:integration` | Migrations and constraints on PGlite, and on PostgreSQL if available |
| `npm run test:e2e`         | Browser tests on a temporary PostgreSQL database                     |

The browser tests and PostgreSQL suites need `LIFEOS_TEST_ADMIN_URL`, for example `postgresql://lifeos:lifeos@127.0.0.1:5433/lifeos` for the Docker database. They only accept a local server and remove what they create.

## Rules

- Take the user id from the session, never from the form.
- Validate input with a schema in `lib/validations/`.
- Change the schema with `npm run db:generate` and review the SQL. A migration must keep the version that is live working; see [the release order](docs/deployment.md#release-order).
- Add a test for each fixed bug and each new rule.
- Work on a branch and open a pull request. Describe the reason for the change, not only the change.

[docs/architecture.md](docs/architecture.md) explains how the parts fit together.
