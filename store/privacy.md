# Privacy answers for the store forms

The policy text lives in [PRIVACY.md](../PRIVACY.md): https://github.com/GrantTotinov/Popless/blob/main/PRIVACY.md

## Chrome Web Store "Privacy practices" tab

Single purpose: "Stops unwanted things that pop up on web pages: pop-up and pop-under windows, fake virus warning pages, and notification permission requests."

Data usage: tick nothing. No data is collected or transmitted. Tick the three certifications.

Remote code: no. The scam rules and all scripts ship inside the package.

Permission justifications:

- `storage`: saves the sites where the user turned pop-up or notification blocking off, and a local count of what was blocked, shown on the toolbar badge. The allowed sites use storage.sync so the list follows the user's own browser account. Nothing is sent to the developer or anyone else.
- `scripting`: registers the blocking scripts with scripting.registerContentScripts, so they run in the page's main world at document_start and skip the sites the user allowed. The scripts are files inside the package; no code is fetched or injected from outside.
- Host access (`http://*/*`, `https://*/*`): pop-ups, pop-unders, fake virus warnings and notification requests can come from any website, so the blocking scripts must run on every page and frame from the start of the page load. Each page is checked on the device. Popless makes no network requests and never stores or sends the pages a user visits; it only counts what it blocked.

## Store images

`store/assets/`: five 1280 x 800 screenshots (`1-popups.png` to `5-free.png`), `promo-small-440x280.png`, `promo-marquee-1400x560.png` and `store-icon-128.png`. All are 24-bit PNG without alpha, except the icon. Screenshots 1 and 4 draw a simplified toast and toolbar popup, not the exact extension UI.

## AMO

- Data collection: `{"required": ["none"]}` (already in `wxt.config.ts`).
