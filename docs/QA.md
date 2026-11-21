# Manual checks

What `pnpm e2e` cannot cover. Run before each release, in Chrome, Edge and Firefox.

## Pop-ups

- [ ] A streaming or download site known for "click anywhere" ads: first click on the video opens no tab; the toast appears; the badge counts.
- [ ] "Sign in with Google" (or another OAuth window) on a site still opens and completes.
- [ ] A PayPal or card payment button that opens a window still works.
- [ ] Share buttons (X, Facebook, LinkedIn) still open their window.
- [ ] Middle-click and Ctrl+click on normal links still open new tabs.
- [ ] Toolbar popup on a real site: shows the site, the page count, both switches. Turning pop-up blocking off and pressing Reload lets the site's pop-ups through; turning it on again blocks them.

## Fake virus warnings

- [ ] A saved copy of a real tech support scam page (open it from a local server, never the live scam site): the warning covers it, the tab is muted, "Get me out of here" closes the tab and opens the safe page with no "Leave site?" dialog.
- [ ] Same page after clicking into it (fullscreen + Keyboard Lock): fullscreen ends, Esc works again.
- [ ] Cloud gaming or remote desktop site in fullscreen with keyboard lock: no warning.
- [ ] Long news articles about tech support scams: no warning.

## Notifications

- [ ] A site that asks for notifications on load: no browser prompt, the toast appears once.
- [ ] "Allow on this site" in the toast, then Reload: the browser prompt appears normally.
- [ ] Sites already allowed in browser settings keep sending notifications (Popless does not change existing choices).
- [ ] Clean-up page: Chrome and Edge open their notification settings; Firefox shows the steps only.

## Firefox

- [ ] After install, Popless has access to all sites (about:addons > Popless > Permissions). If not, it must not fail silently (welcome page, M2).
