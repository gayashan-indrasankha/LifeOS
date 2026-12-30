# Deployment

The web app runs on Vercel with a Neon PostgreSQL database. Vercel deploys every push to `main`. Database migrations are applied by hand, before the merge.

## Environment variables

Set these for **Production** in Vercel. Never put real values in Git.

| Variable                | Value                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | Neon **pooled** URL with `sslmode=require` or `sslmode=verify-full`                          |
| `BETTER_AUTH_SECRET`    | Random value of at least 32 characters, different in every environment                       |
| `BETTER_AUTH_URL`       | The public HTTPS address, without a path                                                     |
| `NEXT_PUBLIC_APP_URL`   | The same address                                                                             |
| `SMTP_URL`              | Mail server for verification codes, see below                                                |
| `EMAIL_FROM`            | Sender, for example `LifeOS <you@example.com>`                                               |
| `CONTACT_EMAIL`         | Optional. Shown publicly on the privacy and account deletion pages                           |
| `REALTIME_DATABASE_URL` | Optional. Direct database URL for live updates; by default it is derived from a Neon address |

`MIGRATION_DATABASE_URL` is optional and used only on the computer that runs migrations. Use the Neon **direct** URL for it.

The build stops when a production value is missing or unsafe, such as a database without TLS or the placeholder secret from `.env.example` (`lib/env.ts`).

Preview deployments need their own database branch, secret, and mail settings. Do not give them production values.

## Email

Accounts are confirmed with a code sent by email, so production needs an SMTP server. Changing provider means changing two variables, not code. Characters such as `@` in the user name or password must be URL-encoded (`@` becomes `%40`).

**Gmail**, enough for personal use:

1. Turn on 2-Step Verification for the Google account.
2. Create an app password at <https://myaccount.google.com/apppasswords>.
3. Set the variables, writing the app password without spaces:

   ```text
   SMTP_URL=smtps://you%40gmail.com:abcdefghijklmnop@smtp.gmail.com:465
   EMAIL_FROM=LifeOS <you@gmail.com>
   ```

Gmail limits how many messages an account can send in a day, and mail to strangers may land in spam.

**A mail provider with your own domain**, better for public use: add the domain at the provider, create the SPF and DKIM records it shows, wait until it is verified, then use its SMTP address and an `EMAIL_FROM` on that domain.

Locally, leave `SMTP_URL` empty. Codes are then printed in the server log.

### Existing accounts

An account created before email verification existed is asked for a code at its next login. The code goes to the address of the account, so that inbox must be reachable. No data changes.

## Release order

1. Check that the pull request is green. The version now live keeps running after its database is migrated, so a new migration must not remove or rename anything that version uses.
2. In Neon, create a branch of the production database. This is the backup.
3. Apply the migrations from the pull request branch. In PowerShell, which asks for the URL and keeps it out of the history:

   ```powershell
   $env:MIGRATION_DATABASE_URL = [Net.NetworkCredential]::new('', (Read-Host 'Direct Neon URL' -AsSecureString)).Password
   npm run db:migrate
   Remove-Item Env:MIGRATION_DATABASE_URL
   ```

   In Bash: `MIGRATION_DATABASE_URL='<direct Neon URL>' npm run db:migrate`. Never use `db:push` on production.

4. Merge. Vercel builds and deploys.
5. Open `/api/health`, then log in, save a habit check-in, and log out.

If step 3 was forgotten, the production build stops with the names of the missing migrations and the previous deployment stays live (`scripts/build-vercel.mjs`). Apply them and redeploy. The check only reads.

## Rollback and restore

**The new version is broken.** In Vercel, open the last good deployment and choose **Instant Rollback**. The older code still works with the newer database, because migrations never remove what the previous version uses. Then fix the problem with a new commit.

**A migration is wrong.** Write a new migration that corrects it. Do not edit or delete one that has been applied.

**Data is lost or damaged.** Restore in Neon, either from the branch made in step 2 or to an earlier point in time. How far back you can go depends on the Neon plan. Check the restored branch first, then point `DATABASE_URL` at it and redeploy. Anything saved after that point is lost.

Each user can also export a JSON backup in Settings and restore it there.

## Logs

Server errors are single JSON lines with an `event` name, such as `request_failed`, so they can be searched in the Vercel logs. They contain the route pattern and an error code, but no request headers, query strings, or database values. `/api/health` answers `ok` only when the database can be reached.

## Settings on GitHub

- Protect `main`: require a pull request and the **Quality gate** and **installer** checks.
- Turn on private vulnerability reporting, Dependabot alerts, and Dependabot security updates.
