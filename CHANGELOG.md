# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- License: CC BY-NC-ND 4.0.
- Public privacy policy and account deletion pages.
- An Android version for Google Play: online only, on every processor type, built for Android 16.

### Changed

- The Android app keeps its place when the screen turns or the theme changes, and stays above the keyboard.

## [1.0.0] - 2026-12-30

### Added

- Email verification for new accounts, password reset by email, and optional sign-in codes.
- Account settings: change the name, email and password, see and sign out devices, delete the account.
- A public landing page, link previews, and icons for installing the site as an app.
- A welcome screen for new accounts, confirmation messages after saving, and error pages that offer a way back.
- Unfinished one-time tasks are carried over to today, and a repeating task can be ended without losing its history.
- Limits on sign-in attempts and on emailed codes.
- A production build that stops when the database is missing a migration.
- One JSON log line for each server error, without personal data.
- Code scanning, dependency updates, a dependency audit, and test coverage in CI.
- A release workflow that publishes Windows installers with checksums.
- `npm run dev:embedded`, which starts the local database and the app together.

### Changed

- Reworked navigation, dashboard, Today, Week, Goals, Career, monthly insights and settings, on phones too.
- Yesterday can still be checked off; older days stay locked.
- New accounts use the time zone of the browser.
- Lists of applications and practice load one page at a time.
- CI runs in parallel jobs and includes five database suites that were never run before.
- Unit tests start a browser environment only for component tests.
- Documentation moved to `docs/`.
- Environment variables use the `LIFEOS_` prefix.

### Fixed

- A task moved past its end date disappeared from every day. Migration 0029 brings such tasks back.
- Changing the stage of an application could hang in the offline apps.
- Editing a habit no longer removes a schedule change that is planned for later.
- A backup can be restored into another account on the same server, and invalid files are rejected before anything changes.
- A failed save shows a message in the form instead of an error page.
- The Windows installer carries every module the server needs. With Next.js 16.5 the installed app could not start.
- Packaging stops when a `.env` file would be included.

### Security

- A content security policy with a new nonce for every response, and other security headers.
- Upgraded Next.js, Better Auth, and Zod to versions without known high or critical vulnerabilities.
- The embedded database of the desktop and Android apps requires a random password for each launch.
- The desktop app passes its server only the system variables it needs, and applies its navigation rules to every window.
- The Android app allows unencrypted traffic only to its own local server.
- The local Docker database is reachable only from the same computer.

## [0.1.0] - 2026-11-04

The last version before the changelog: goals, weekly planning, Today, habits, evidence, reviews, backups, and the web, Windows, and Android apps.

[Unreleased]: https://github.com/gayashan-indrasankha/LifeOS/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/gayashan-indrasankha/LifeOS/releases/tag/v1.0.0
