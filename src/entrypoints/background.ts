import { isKind, type Message } from '../lib/messages';
import { allowedSites, KINDS, setAllowed } from '../lib/settings';
import { siteOf, sitePatterns, webUrl } from '../lib/sites';
import { addCount, type Counts } from '../lib/stats';

const MATCHES = ['http://*/*', 'https://*/*'];

export default defineBackground(() => {
  // The page-world guards are registered here, not in the manifest, so the sites the user allowed
  // can be left out. Pages pick up a change on their next load.
  const register = async () => {
    const [popupSites = [], notificationSites = []] = await Promise.all(KINDS.map(allowedSites));
    const guard = (id: string, allowed: string[], allFrames: boolean) => ({
      id,
      js: [`content-scripts/${id}.js`],
      matches: MATCHES,
      ...(allowed.length > 0 && { excludeMatches: sitePatterns(allowed) }),
      runAt: 'document_start' as const,
      world: 'MAIN' as const,
      allFrames,
      // about:blank and srcdoc frames: ad scripts open windows from those to get around guards.
      matchOriginAsFallback: true,
    });
    await browser.scripting.unregisterContentScripts();
    await browser.scripting.registerContentScripts([
      guard('popups', popupSites, true),
      guard('notifications', notificationSites, true),
      guard('guard', [], false), // fake warnings take over the whole tab, from the top frame
    ]);
  };
  let queue = Promise.resolve();
  const sync = () =>
    (queue = queue.then(register).catch((err: unknown) => console.error('Popless:', err)));

  browser.runtime.onInstalled.addListener(() => void sync());
  // Registered scripts persist, but a browser update or a failed register should not leave holes.
  browser.runtime.onStartup.addListener(() => void sync());
  // Allowed sites can also change on another device.
  browser.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void sync();
  });

  // The badge counts what was blocked on the page in each tab. A new page starts at zero.
  browser.tabs.onUpdated.addListener((tabId, info) => {
    if (info.status === 'loading') void browser.action.setBadgeText({ tabId, text: '' });
  });
  // ponytail: read-modify-write on the badge, two blocks in the same instant can count once.
  const bump = async (tabId: number, kind: keyof Counts) => {
    const n = Number(await browser.action.getBadgeText({ tabId })) || 0;
    await browser.action.setBadgeBackgroundColor({
      tabId,
      color: kind === 'scam' ? '#b3261e' : '#0f766e',
    });
    await browser.action.setBadgeText({ tabId, text: String(n + 1) });
    await addCount(kind);
  };

  browser.runtime.onMessage.addListener((msg: Message, sender, sendResponse) => {
    const tab = sender.tab;
    if (msg.type === 'allow') {
      // From Popless's own pages: the site they name. From a web page: its tab's site, never one
      // the page names.
      const ours = sender.url?.startsWith(browser.runtime.getURL('/'));
      const site = ours ? siteOf(`https://${msg.site ?? ''}/`) : siteOf(tab?.url ?? '');
      if (!isKind(msg.kind) || !site) return;
      void setAllowed(msg.kind, site, msg.allowed === true)
        .then(sync)
        .then(() => sendResponse());
      return true; // reply once the guards are registered again
    }
    if (tab?.id === undefined) return;
    const tabId = tab.id;
    switch (msg.type) {
      case 'blocked': {
        if (!isKind(msg.kind)) return;
        const toast: Message = { type: 'toast', kind: msg.kind, url: webUrl(msg.url) };
        void bump(tabId, msg.kind)
          // Blocks in frames show in the top frame, where the user is looking.
          .then(() => browser.tabs.sendMessage(tabId, toast, { frameId: 0 }))
          .catch(() => {}); // the page is gone, or Popless does not run on it
        return;
      }
      case 'open': {
        const url = webUrl(msg.url);
        if (url) void browser.tabs.create({ url, index: tab.index + 1, openerTabId: tabId });
        return;
      }
      case 'scam':
        // Fake warnings often play a loud recorded voice.
        void browser.tabs.update(tabId, { muted: true });
        void bump(tabId, 'scam');
        return;
      case 'stay':
        void browser.tabs.update(tabId, { muted: false });
        return;
      case 'leave':
        void browser.tabs
          .create({
            url: browser.runtime.getURL('/safe.html'),
            index: tab.index + 1,
            windowId: tab.windowId,
          })
          .then(() => browser.tabs.remove(tabId));
        return;
    }
  });
});
