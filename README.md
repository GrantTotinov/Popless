# Popless

Pop-up blocker that also stops fake virus warnings and notification spam. Free and open source, with no tracking.

- **Pop-ups and pop-unders:** windows and tabs you did not ask for are blocked. Buttons and links you click still work. A small message tells you what was blocked, with "Open it" and "Allow on this site".
- **Fake virus warnings:** pages that pretend your computer is infected and show a phone number get covered with a clear warning and a "Get me out of here" button. The tab is muted.
- **Notification spam:** sites cannot ask to show notifications unless you allow them. A clean-up page shows how to remove sites that already send them.
- **Your choice per site:** turn pop-up or notification blocking off for a site from the toolbar button.
- **Nothing leaves your device:** Popless makes no network requests. No analytics, no remote rules, no ads.

Built for Chrome, Edge and Firefox (Manifest V3).

## Why it needs access to all websites

Pop-ups and fake warnings can come from any site, so Popless has to watch for them on every page. It checks each page on your device and never stores or sends what you browse: it only counts what it blocked.

## Development

Needs Node 22.18+ and pnpm.

```sh
pnpm install
pnpm dev          # Chrome with live reload
pnpm test         # unit tests
pnpm e2e          # real extension in Playwright Chromium, local test pages only
pnpm build        # Chrome, Edge and Firefox builds in .output/
```

## License

MIT
