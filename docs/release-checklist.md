# Release checklist

Copy this list into the release pull request.

## Before the merge

- [ ] The version in `package.json` is raised and `CHANGELOG.md` has a dated section for it
- [ ] The Quality gate, Windows, and CodeQL checks are green
- [ ] New migrations keep the live version working, and are applied to production ([order](deployment.md#release-order))
- [ ] New environment variables are set in Vercel

## After the deployment

- [ ] `/api/health` answers `ok`
- [ ] A new test account can register, enter its emailed code, log out, and log in
- [ ] A habit check-in is still there after a reload, and the JSON export downloads
- [ ] The logs show no new errors
- [ ] The test account is deleted

## Windows

- [ ] Push the tag: `git tag v1.2.3`, then `git push origin v1.2.3`. The Release workflow builds both installers and publishes them with checksums
- [ ] Install the offline variant on a test computer: folder choice, shortcuts, first start
- [ ] Install over the previous version: the local data is still there
- [ ] Uninstall: the program is gone and the data folder remains

## Android, built by hand

- [ ] `npm run android:release-apk` with the release key ([guide](android.md))
- [ ] Install over the previous version: the account and data are still there
- [ ] Offline variant: register, close, and reopen in airplane mode
- [ ] Google Play: `npm run android:play`, sign, and upload ([guide](android.md#google-play))
