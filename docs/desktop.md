# LifeOS for Windows

LifeOS is packaged as a Windows installer in two variants.

| Installer                           | Where data lives                          | Internet   |
| ----------------------------------- | ----------------------------------------- | ---------- |
| `LifeOS-Setup-<version>.exe`        | On this computer, in an embedded database | Not needed |
| `LifeOS-Online-Setup-<version>.exe` | In your account on the hosted site        | Required   |

Both are attached to each [GitHub Release](https://github.com/gayashan-indrasankha/LifeOS/releases) with a `SHA256SUMS.txt` file. The Windows workflow also keeps the offline installer of every pull request for seven days under **Artifacts**. Both variants use the same app ID, so installing one replaces the other; the local data stays. See [cloud-apps.md](cloud-apps.md) for the online variant.

## Install and uninstall

Run the installer and follow its setup wizard. You can install for your Windows account or for all users, choose the installation directory, and create desktop and Start Menu shortcuts. The final page can launch LifeOS. Because the installer is currently unsigned, Windows may show an unknown publisher warning.

Setup grants Windows sandboxed processes read and execute access to the chosen LifeOS program folder. This prevents a startup crash on folders whose inherited permissions omit application-package access. The grant does not apply to your LifeOS data folder.

Remove LifeOS through **Windows Settings → Apps → Installed apps** or its Start Menu uninstall entry. Closing the app before uninstalling or upgrading lets its embedded database shut down cleanly. Uninstalling the program does not delete your LifeOS data. Installing a newer version for the same Windows account uses that account's existing data.

LifeOS keeps its database and encrypted session secret in the current Windows user's application data directory (`%APPDATA%\LifeOS`). If an older HabitFlow desktop database exists, it continues using `%APPDATA%\HabitFlow` instead. These directories are separate from the chosen program installation directory, so choosing another install location or uninstalling the program leaves the data in place. Each Windows account has its own data. Back up the application data directory before replacing or moving a PC, with LifeOS closed; moving only the installer does not move your data. The desktop database is separate from local Docker PostgreSQL and Neon, and the installer does not import their accounts or habits.

## Build from source

On Windows with Node.js 24 and npm installed, from the repository root:

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run desktop:package
```

The installer is written to `dist-desktop/LifeOS Setup <version>.exe`. The build also creates `dist-desktop/win-unpacked/` for package verification. Generated output is ignored by Git. Packaging stops if the build output contains a `.env` file, because the installer would then carry its secrets. A release distributed to others should be code signed.

The desktop process starts an embedded PGlite database, applies the checked-in Drizzle migrations, and starts the Next.js standalone server on a random `127.0.0.1` port. It opens that server in an Electron window.

The offline app has no mail provider, so it does not send verification codes and has no password reset by email. Keep the password safe, and export a backup from time to time.

## Security

- The window has no Node.js access, runs in the Chromium sandbox, stays on the app's own address, and refuses every permission request.
- The session secret is encrypted with Windows secure storage.
- The embedded database accepts only connections that know a random password, which is new at each launch and exists only in memory and in the server process.
- The server process gets a short list of system variables, not the whole environment of the user.
- Other programs on the same computer can still open the app's local web address, where they meet the login page. A program running as the same Windows user can read the database files directly. Use separate Windows accounts on a shared computer.

## Verify a build

After `npm run build`, `npm run desktop:smoke` checks the server with a temporary database and signed-in routes, without opening a window. The Windows workflow builds the installer, then runs `node tests/desktop/packaged-app.mjs` against the unpacked app: a real window, saved data, a clean shutdown, and the same data after a restart. No automated test runs the installer itself, so its wizard and the uninstall entry are on the [release checklist](release-checklist.md).
