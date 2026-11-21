import '../../lib/ui.css';
import { localize, t } from '../../lib/i18n';
import type { Message } from '../../lib/messages';
import { allowedSites, KINDS } from '../../lib/settings';
import { siteOf, webUrl } from '../../lib/sites';
import { loadCounts } from '../../lib/stats';

localize();
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
// The URL is only there for http(s) pages, where Popless has access.
const site = siteOf(webUrl(tab?.url) ?? '');
if (tab?.id !== undefined && site) {
  const tabId = tab.id;
  $('site').textContent = site;
  $('site-section').hidden = false;
  $('page-count').textContent = t(
    'blockedOnPage',
    (await browser.action.getBadgeText({ tabId })) || '0',
  );
  for (const kind of KINDS) {
    const box = $<HTMLInputElement>(kind);
    box.checked = !(await allowedSites(kind)).includes(site);
    box.addEventListener('change', async () => {
      box.disabled = true;
      await browser.runtime.sendMessage({
        type: 'allow',
        kind,
        allowed: !box.checked,
        site,
      } satisfies Message);
      box.disabled = false;
      $('reload-row').hidden = false;
    });
  }
  $('reload').addEventListener('click', () => {
    void browser.tabs.reload(tabId);
    window.close();
  });
} else {
  $('unsupported').hidden = false;
}

const counts = await loadCounts();
$('totals').textContent = t('totals', [
  String(counts.popup),
  String(counts.notification),
  String(counts.scam),
]);
$('cleanup').addEventListener('click', (e) => {
  e.preventDefault();
  void browser.tabs.create({ url: browser.runtime.getURL('/cleanup.html') });
  window.close();
});
