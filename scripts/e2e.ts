// End-to-end check of the built Chrome extension in Playwright's Chromium.
// Test pages come from a local server on two hosts (127.0.0.1 is the site, localhost plays the ad
// network), so this sends no traffic anywhere.
// Usage: pnpm e2e   (builds with --mode e2e first; add --headed to watch)
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';

// Callbacks passed to sw.evaluate run inside the extension service worker.
declare const chrome: typeof import('wxt/browser').browser;

const html = (title: string, body: string) =>
  `<!doctype html><meta charset="utf-8"><title>${title}</title><body>${body}</body>`;

const PAGES: Record<string, string> = {
  '/page.html': html(
    'Test page',
    `<style>
      body { margin: 0; font: 16px sans-serif; }
      #content { width: 200px; height: 80px; background: #ccc; }
      #overlay { position: fixed; top: 400px; left: 0; width: 300px; height: 200px; opacity: 0; }
    </style>
    <button id="signin">Sign in</button>
    <div id="content">Video player</div>
    <a id="link" href="/target.html?link" target="_blank">Read more</a>
    <div id="synthetic">Play</div>
    <button id="notify">Notify me</button>
    <a id="overlay" target="_blank"></a>
    <script>
      const AD = 'http://localhost:' + location.port + '/target.html?ad';
      overlay.href = AD;
      signin.onclick = () => window.open('/target.html?signin', 'signin', 'width=400,height=400');
      content.onclick = () => window.open(AD);
      // "Click anywhere" ad script: also fires on the real link.
      document.addEventListener('click', (e) => { if (e.target.id === 'link') window.open(AD); });
      synthetic.onclick = () => {
        const a = document.createElement('a');
        a.href = AD;
        a.target = '_blank';
        a.click();
      };
      notify.onclick = async () => { document.title = await Notification.requestPermission(); };
    </script>`,
  ),
  '/target.html': html('Target', 'Opened'),
  '/scam.html': html(
    'Security Alert',
    `<h1>Windows Defender Security Center</h1>
    <p>Access to this PC has been blocked for security reasons.</p>
    <p>Your computer has been infected with a Trojan Spyware. Your passwords have been compromised.</p>
    <p>Call Microsoft Support: +1-888-555-0123 (Toll Free)</p>`,
  ),
  '/scam-dialogs.html': html(
    'Warning',
    `<p>Security warning. Virus found on your PC. Contact the technician: 1 800 555 0147</p>
    <button id="go">OK</button>
    <script>go.onclick = () => { for (let i = 0; i < 5; i++) alert('Virus found!'); };</script>`,
  ),
  '/article.html': html(
    'How to spot a tech support scam',
    `<h1>How to spot a tech support scam</h1>
    <p>Scammers show a pop-up saying your computer has been infected, with an error code and a
    number like 1-888-555-0123 to call Microsoft. Do not call it.</p>
    <p>${'Microsoft never shows phone numbers in its error messages. '.repeat(100)}</p>`,
  ),
};

const server = createServer((req, res) => {
  const page = PAGES[new URL(req.url ?? '/', 'http://x').pathname];
  if (!page) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
});
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address() as AddressInfo;
const url = (path: string) => `http://127.0.0.1:${port}${path}`;

const results: string[] = [];
const check = async (name: string, fn: () => Promise<void>) => {
  try {
    await fn();
    results.push(`PASS  ${name}`);
  } catch (err) {
    const lines = (err as Error).message.split('\n').filter((l) => l.trim());
    results.push(`FAIL  ${name}\n      ${lines.slice(0, 4).join('\n      ')}`);
  }
};

const EXT = resolve('.output/chrome-mv3-e2e');
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'popless-')), {
  channel: 'chromium',
  headless: !process.argv.includes('--headed'),
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
try {
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  const extPage = (name: string) => `chrome-extension://${new URL(sw.url()).host}/${name}.html`;
  /** Waits until the background registered the page-world guards (after install or a change). */
  const guardsReady = () =>
    sw.evaluate(async () => {
      for (let i = 0; i < 50; i++) {
        if ((await chrome.scripting.getRegisteredContentScripts()).length === 3) return;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('page-world guards not registered');
    });
  await guardsReady();

  /** URLs of the tabs and windows opened while `action` runs. Closes them again. */
  const opened = async (action: () => Promise<unknown>, ms = 1200) => {
    const pages: Page[] = [];
    const add = (p: Page) => pages.push(p);
    ctx.on('page', add);
    await action();
    await new Promise((r) => setTimeout(r, ms));
    ctx.off('page', add);
    await Promise.all(pages.map((p) => p.waitForLoadState().catch(() => {})));
    const urls = pages.map((p) => p.url());
    await Promise.all(pages.map((p) => p.close()));
    return urls;
  };
  const tab = (path: string) =>
    sw.evaluate(async (path) => {
      const t = (await chrome.tabs.query({})).find((t) => t.url?.includes(path));
      if (!t?.id) throw new Error(`no tab for ${path}`);
      return {
        badge: await chrome.action.getBadgeText({ tabId: t.id }),
        muted: t.mutedInfo?.muted ?? false,
      };
    }, path);

  // --screenshots: light and dark screenshots in .output/screenshots, for review and store images.
  const shots = process.argv.includes('--screenshots') ? '.output/screenshots' : undefined;
  const screenshot = async (p: Page, name: string) => {
    if (!shots) return;
    for (const scheme of ['light', 'dark'] as const) {
      await p.emulateMedia({ colorScheme: scheme });
      await p.screenshot({ path: `${shots}/${name}-${scheme}.png` });
    }
  };

  const page = await ctx.newPage();
  await page.goto(url('/page.html'));

  await check('A button opens its window (sign-in, payment)', async () => {
    const urls = await opened(() => page.click('#signin'));
    assert.deepEqual(urls, [url('/target.html?signin')]);
  });

  await check('A click on page content opens no ad, and says so', async () => {
    const urls = await opened(() => page.click('#content'));
    assert.deepEqual(urls, []);
    assert.match((await page.locator('.toast').textContent()) ?? '', /blocked a pop-up/);
  });

  await check('A real link opens, the ad on the same click does not', async () => {
    const urls = await opened(() => page.click('#link'));
    assert.deepEqual(urls, [url('/target.html?link')]);
  });

  await check('An invisible link over the page is blocked', async () => {
    const urls = await opened(() => page.mouse.click(100, 500));
    assert.deepEqual(urls, []);
  });

  await check('A link clicked by a script is blocked', async () => {
    const urls = await opened(() => page.click('#synthetic'));
    assert.deepEqual(urls, []);
  });

  await check('Badge counts what was blocked on the page', async () => {
    assert.equal((await tab('/page.html')).badge, '4');
    assert.match((await page.locator('.toast').textContent()) ?? '', /blocked 4 pop-ups/);
    await screenshot(page, 'toast');
  });

  await check('"Open it" opens the blocked pop-up', async () => {
    const urls = await opened(() => page.getByRole('button', { name: 'Open it' }).click());
    assert.deepEqual(urls, [`http://localhost:${port}/target.html?ad`]);
  });

  await check('Notification requests are answered "no" without a prompt', async () => {
    await page.click('#notify');
    await page.waitForFunction(() => document.title !== 'Test page');
    assert.equal(await page.title(), 'denied');
    assert.match((await page.locator('.toast').textContent()) ?? '', /notifications/);
  });

  await check('"Allow on this site" turns blocking off after a reload', async () => {
    await page.getByRole('button', { name: 'Allow on this site' }).click();
    await page.getByRole('button', { name: 'Reload' }).click();
    await page.waitForLoadState();
    const native = await page.evaluate(() =>
      Notification.requestPermission.toString().includes('[native code]'),
    );
    assert.ok(native, 'notification requests are still blocked');
    // Pop-ups are still blocked: they have their own allow list.
    assert.deepEqual(await opened(() => page.click('#content')), []);
    await page.getByRole('button', { name: 'Allow on this site' }).click();
    await page.getByRole('button', { name: 'Reload' }).click();
    await page.waitForLoadState();
    assert.equal(await page.evaluate(() => window.open.toString().includes('[native code]')), true);
  });

  await sw.evaluate(() => chrome.storage.sync.clear());
  await new Promise((r) => setTimeout(r, 500));
  await guardsReady();

  await check('A fake virus warning is covered, muted, and closed on request', async () => {
    const scam = await ctx.newPage();
    await scam.goto(url('/scam.html'));
    const leave = scam.getByRole('button', { name: 'Get me out of here' });
    await leave.waitFor({ timeout: 3000 });
    assert.ok(await scam.getByRole('heading', { name: 'Stop. This is a scam.' }).isVisible());
    await screenshot(scam, 'rescue');
    assert.deepEqual(await tab('/scam.html'), { badge: '1', muted: true });
    const urls = await opened(async () => {
      await leave.click();
      await scam.waitForEvent('close');
    });
    assert.deepEqual(urls, [extPage('safe')]);
  });

  await check('Weaker scam text plus a dialog loop: the loop stops, then the warning', async () => {
    const scam = await ctx.newPage();
    let dialogs = 0;
    scam.on('dialog', (d) => {
      dialogs++;
      void d.accept();
    });
    await scam.goto(url('/scam-dialogs.html'));
    await scam.waitForTimeout(2000);
    assert.equal(await scam.locator('dialog').count(), 0, 'warned before the dialogs');
    await scam.click('#go');
    await scam.getByRole('button', { name: 'Get me out of here' }).waitFor({ timeout: 3000 });
    assert.equal(dialogs, 2, 'dialogs after the third call');
    await scam.getByRole('button', { name: 'This is a mistake, show the page' }).click();
    await scam.locator('dialog').waitFor({ state: 'detached', timeout: 1000 });
    await scam.waitForTimeout(300);
    assert.equal((await tab('/scam-dialogs.html')).muted, false);
    await scam.close();
  });

  await check('An article about scams is left alone', async () => {
    const article = await ctx.newPage();
    await article.goto(url('/article.html'));
    await article.waitForTimeout(2500);
    assert.equal(await article.locator('dialog').count(), 0);
    await article.close();
  });

  await check('Clean-up page opens the browser notification settings', async () => {
    const cleanup = await ctx.newPage();
    await cleanup.goto(extPage('cleanup'));
    assert.equal(await cleanup.locator('#steps li').count(), 3);
    await screenshot(cleanup, 'cleanup');
    const urls = await opened(() => cleanup.click('#open'));
    assert.deepEqual(urls, ['chrome://settings/content/notifications']);
    await cleanup.goto(extPage('safe'));
    await screenshot(cleanup, 'safe');
    await cleanup.close();
  });

  await check('Toolbar popup: totals, and no site controls on its own page', async () => {
    const popup = await ctx.newPage();
    await popup.goto(extPage('popup'));
    assert.ok(await popup.locator('#unsupported').isVisible());
    await popup.setViewportSize({ width: 340, height: 360 });
    await screenshot(popup, 'popup');
    assert.match(
      (await popup.locator('#totals').textContent()) ?? '',
      /Pop-ups blocked: 5. Notification requests blocked: 1. Fake warnings stopped: 2./,
    );
    await popup.close();
  });
} finally {
  await ctx.close();
  server.close();
}

console.log(results.join('\n'));
if (results.some((r) => r.startsWith('FAIL'))) process.exit(1);
console.log(`\nAll ${results.length} checks passed (Chromium).`);
