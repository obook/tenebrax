# Tenebrax roadmap

Upcoming tasks and ideas, numbered `R..`. Done tasks stay checked as a record;
new ideas go at the bottom of the most relevant section with the next free
number.

## Releasing a new version

1. Change the code in `src/`.
2. Bump `version` in `src/manifest.json`. AMO rejects a version number it has
   already received.
3. Run `./build.sh`. It runs the tests, then writes
   `dist/tenebrax-v<version>.xpi`.
4. Optional: `npx web-ext@8 lint --source-dir src`.
5. Commit and push.
6. Submit the `.xpi` on the AMO Developer Hub, "On your own" (unlisted).
7. Once AMO has signed it, download the signed `.xpi` into `dist/`.
8. Tag `v<version>`, push the tag, create the GitHub release and attach the
   signed `.xpi` as `tenebrax-<version>-signed.xpi`.
9. Add the version to `updates.json` (link to the release asset, `sha256sum`
   of the signed `.xpi` as `update_hash`), commit and push. Firefox reads the
   file from `main`, so it only offers the update after this push.

## To check on x.com

- [ ] **R01.** Check the "protected" alert on a real protected account. The
  `privacy.protected` field exists in X data, its value on a protected account
  was never observed.
- [ ] **R02.** Check that the badge fits on the name line in tweets with a long
  display name.
- [ ] **R03.** Check that clicking a badge inside a tweet copies the summary
  without opening the tweet.
- [ ] **R04.** Check that the toast shows on both light and dark themes.

## Maintenance

- [ ] **R05.** Watch for X changes. The extension depends on:
  - the markup: `.x-middot-group` (tweets), `div:has(> span > h1)` (profile
    header) and the `@handle` text in a leaf `span`. X dropped all
    `data-testid` attributes in late 2026; the `UserCell` target (lists) is
    left from the old markup and needs a new selector;
  - `fetch` (GraphQL) and XHR responses on `/graphql/` and `/i/api/`;
  - the API fields `core.screen_name`, `relationship_counts`, `tweet_counts`,
    `core.created_at` and `privacy.protected`, with the older `legacy.*`
    fields as fallback.
- [ ] **R06.** Add `web-ext-artifacts/` to `.gitignore` before the first
  `web-ext sign`.

## Ideas

- [x] **R07.** Automatic updates of the signed extension: `update_url` in the
  manifest points to `updates.json` on `main`, as in albert-correcteur. Only
  versions from 0.1.3 on check it; 0.1.2 and older need a manual install.
- [ ] **R08.** Options page to set the alert thresholds. The content script
  runs in the MAIN world and cannot read `browser.storage`: it would need a
  second content script in the isolated world to pass the settings, and the
  `storage` permission.
- [ ] **R09.** Reply count per account. X sends no such count with user data
  (only per-tweet `reply_count`), so there is no cheap way to get it.
