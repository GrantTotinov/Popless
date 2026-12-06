# Popless: build brief

Cross-browser extension: blocks pop-ups and pop-unders, stops fake "your computer is infected, call this number" pages, and stops notification spam. Runs on the device, open source, no tracking. Owner: Grant, solo developer (also ships AI Exporter, PlainSight and PixelSave). Positioning: the safe alternative to Poper Blocker (2M users), after the September 2026 researchers' report about it. Never call Poper Blocker spyware in copy: write "after the researchers' report". Source: the Downloads note "Четвърто разширение_ безопасен блокер на изскачащи прозорци и фалшиви вирусни предупреждения.md".

## Working rules

- Work milestone by milestone. At the end of each one: everything builds, tests pass, short summary, list what is unverified, wait for Grant's review.
- Never give time estimates.
- Ask before adding a dependency not already in package.json.
- No network requests at all: no analytics, telemetry, remote config, remote rules or remote code. Scam rules ship inside the package and change with store updates.
- One purpose (store policy): "stops unwanted things that pop up". No ad blocking, cookie banners, accounts, cloud lists or AI.
- If this brief is wrong (API behaves differently, store rule changed), say so and propose a fix.
- Check current official docs (Chrome extensions, MDN WebExtensions, WXT) before relying on API details from memory.

## Conventions

- TypeScript `strict`. Code, comments, commits, README and GitHub text in English.
- Commits: short, imperative, human. No AI attribution anywhere.
- Bug fixes: test commit first, fix commit second. Branches: `description-issuenumber`.
- No em dashes in user-facing copy (UI strings, store listing, README, release notes).
- User-facing words are for non-technical people (often elderly): short, calm, concrete.
- Windows 11 + PowerShell: npm scripts must be cross-platform (Node scripts, no bash). Package manager: pnpm.
- Same stack and layout as PixelSave and PlainSight (`C:\Repos\PixelSave`, `C:\Repos\PlainSight`): look there first before writing new tooling.

## Architecture (decided in M1)

- WXT, MV3 for Chrome, Edge and Firefox (`--mv3`). Pages are vanilla TS.
- Permissions: `storage`, `scripting`; host access `http://*/*`, `https://*/*` (needed to guard every page). No `tabs`, `history`, `webRequest`, `notifications`.
- Page-world guards (`world: 'MAIN'`, `document_start`, `matchOriginAsFallback`), registered at runtime by `background.ts` with `scripting.registerContentScripts`, so allowed sites go into `excludeMatches` (a change applies on the next page load):
  - `popups.content.ts` (all frames): wraps `window.open`, synthetic link clicks (`click()`, `dispatchEvent`), iframe `contentWindow`, and blocks invisible or page-sized links that open a new tab. Allowed: a click on a button (sign-in, payment), or on a link opening its own site or this one. Everything else returns `null` like a blocked window.
  - `notifications.content.ts` (all frames): `Notification.requestPermission` and `PushManager.subscribe` answer "denied" while the site's permission is still "default".
  - `guard.content.ts` (top frame, every site): reports signals (fullscreen of the whole document, Keyboard Lock, 3 dialogs in 30 s, 5 history entries in 1 s). After a rescue it disarms them and the beforeunload dialog.
- `content.ts` (isolated, all frames, in the manifest): relays blocks to the background; in the top frame shows the toast and runs `isScam()` (`src/lib/scam.ts`, pure, unit-tested) on load, 1.5 s after load and on every signal.
- MAIN <-> isolated talk through DOM CustomEvents with string details (`src/lib/events.ts`). Pages can fake them: everything from a page is validated (`parseBlocked`, `webUrl`), and the background only opens http(s) URLs and only allows the tab's own site.
- Background: per-tab badge count (the badge text is the state, reset when the tab starts loading), lifetime counts in `storage.local`, toast forwarded to frame 0, tab muted on a fake warning, "Get me out" opens `safe.html` and closes the tab.
- Allowed sites: `storage.sync`, keys `popupSites` and `notificationSites`, max 300 each. All changes go through the background `allow` message, which re-registers the guards before replying.
- In-page UI: closed shadow roots (open in `--mode e2e` so Playwright can see them). The warning is a modal `<dialog>` (top layer, above fullscreen pages).

## Testing

- `pnpm test`: Vitest unit tests (scam rules with real-style samples and legit look-alikes, site matching, stored lists, page event parsing, locales).
- `pnpm e2e`: builds `--mode e2e` and runs the real extension in Playwright Chromium against a local server on two hosts (127.0.0.1 = site, localhost = "ad network"). `--screenshots` writes light/dark screenshots to `.output/screenshots`. Playwright is pinned to the version whose Chromium is installed.
- Manual checks automation cannot do: `docs/QA.md`.

## Milestones

- **M0 Scaffold + M1 MVP: done.** The five MVP features: pop-up/pop-under blocking with toast ("Open it", "Allow on this site"), fake warning screen ("Get me out of here" -> safe page, tab muted), notification request blocking + clean-up instructions page, per-site allow (toast and toolbar popup), badge counter + lifetime totals. Unit + e2e tests (14 checks), CI.
- **M2 UI.** Welcome page on install (Firefox: check `permissions.contains` for host access and ask if missing), settings page (allowed sites with remove buttons, totals, review prompt after 10 blocks + 7 days, report link with version/browser/language only, coffee/Sponsors, links to the other extensions), icon, issue templates.
- **M3 i18n.** 19 locales like the other extensions (store plan names EN, DE, FR, ES, PT-BR, IT, PL, BG, TR, RO first; RO is new). Translate the scam phrase lists in `src/lib/scam.ts` for the same languages and add samples to `test/scam.test.ts`.
- **M4 Cross-browser.** `pnpm e2e:edge` (installed Edge) and `pnpm e2e:firefox` (WebDriver BiDi), copied from PixelSave.
- **M5 Store packaging: partly done (2026-12-06, ahead of M2-M4).** Icon and store images come from Grant's own designs: `public/icon/128.png` (96 px artwork, 16 px padding) and 16/32/48 cut from it, `store/assets/` (5 screenshots, both promo tiles, store icon). `store/listing/en.md`, `store/privacy.md` (single purpose, permission justifications), `PRIVACY.md`. Still to do: Edge 300 x 300 logo, other locales, RELEASING, release and submit workflows.

## Known limits (ponytail comments in code)

- Ad scripts that listen on a real button still get a window (buttons may open anything, for sign-in and payment).
- `window.frames[i]` of a brand-new iframe, `form.submit()` into a new window and tab-under redirects are not covered.
- Scam detection is word lists + behaviour, not a classifier. Pages drawn as one image with no text are only caught by the Keyboard Lock + fullscreen + dialogs combination.

## Open decisions for Grant

1. Final name (working name: Popless). Check the exact name in Chrome Web Store, Edge Add-ons, Firefox AMO and EUIPO/USPTO.
2. Whether the GitHub repo is public from day one (the trust pitch needs it public at launch).
3. Chrome Web Store publisher limit (2 by default since 20 Aug 2026): request an increase, or launch on Edge and Firefox first.
