# Production audit

In December 2026 the whole project was reviewed before version 1.0.0: code, tests, delivery, packaging, and documentation. This table lists the main gaps and what was done.

| Severity | Gap                                                                                                 | Fix                                                                                              | Status                   |
| -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------ |
| High     | Accounts were never confirmed by email, and there was no password reset                             | Codes by email for sign-up, reset, and optional sign-in step                                     | Fixed                    |
| High     | Next.js, Better Auth, and Zod had known high or critical vulnerabilities                            | Upgraded; CI fails on new high ones in production packages                                       | Fixed                    |
| High     | A deployment could go live before its database migration                                            | The production build stops when the database is behind                                           | Fixed                    |
| High     | Five of eleven database suites never ran in CI                                                      | All suites run through `npm run test:integration`                                                | Fixed                    |
| High     | Most server actions had no direct test                                                              | Tests for ownership and business rules                                                           | Fixed                    |
| High     | `main` can be changed without passing checks                                                        | One required summary job exists; the owner must turn on branch protection                        | Open: repository setting |
| Medium   | Any local program could open the offline database without a password                                | Random password for each launch                                                                  | Fixed                    |
| High     | The Windows package lacked modules that a newer Next.js needs, so the installed app could not start | The package carries the exact modules Next.js traced, and the packaged-app test checks it        | Fixed                    |
| Medium   | The desktop server inherited the whole user environment                                             | Short list of system variables                                                                   | Fixed                    |
| Medium   | Packaging could include `.env` files                                                                | Packaging stops when it finds one                                                                | Fixed                    |
| Medium   | Windows CI depended on the live site and uploaded an installer it had not tested                    | Pull requests build and test the offline installer; the online one moved to the release workflow | Fixed                    |
| Medium   | Uncaught server errors had no structured log                                                        | One JSON line for each error, without personal data                                              | Fixed                    |
| Medium   | The example secret was accepted in production                                                       | Rejected by `lib/env.ts`                                                                         | Fixed                    |
| Medium   | Local development could fail with several connections to PGlite                                     | `npm run dev:embedded` uses one connection                                                       | Fixed                    |
| Medium   | Running Playwright directly skipped every test and looked green                                     | It stops with an explanation                                                                     | Fixed                    |
| Medium   | No coverage, code scanning, or dependency updates                                                   | Added to CI                                                                                      | Fixed                    |
| Medium   | Android allowed unencrypted traffic to any address                                                  | Allowed only to its own local server                                                             | Fixed                    |
| Low      | Formatting check failed on Windows because of line endings                                          | LF everywhere, with an `.editorconfig`                                                           | Fixed                    |
| Low      | Outdated plans and incorrect statements in the documentation                                        | Corrected, or moved to `docs/history/`                                                           | Fixed                    |
| Low      | No changelog, contribution guide, security policy, or releases                                      | Added; a release is made by pushing a tag                                                        | Fixed                    |

## Still open

- Time blocks, time off, study subjects, milestone reviews and the grammar log have tables, rules and backup support, but no screen in the current design. Their saved data is kept.
- The Windows installers are not code signed, because a certificate costs money. Releases include checksums.
- The Android APK is built and tested by hand. CI tests only its server, because the build needs a third-party Node.js runtime.
- The browser tests run against the development server, not the production build. The production build is covered by the desktop and Android server tests, and by the packaged-app test, which also fails when the content security policy blocks something.
- `drizzle-kit` and `electron-builder` depend on packages with known vulnerabilities and no fixed version. They are development tools and are not part of the running app.
- The Android and desktop apps do not sync offline data with the hosted site. Moving data is an export and an import.
