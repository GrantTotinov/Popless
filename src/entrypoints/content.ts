// Isolated world, every frame. Passes what the page-world guards blocked to the background, and in
// the top frame shows the toast and checks for fake virus warnings.
import { BLOCKED_EVENT, RESCUE_EVENT, SIGNAL_EVENT } from '../lib/events';
import { t } from '../lib/i18n';
import { parseBlocked, type Message } from '../lib/messages';
import { showRescue, showToast } from '../lib/overlay';
import { isScam, SIGNALS, type Signal } from '../lib/scam';
import type { Kind } from '../lib/settings';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_start',
  allFrames: true,
  matchOriginAsFallback: true,
  noScriptStartedPostMessage: true,
  main() {
    // Rejects when the extension was updated or reloaded under this page: nothing left to do.
    const send = (msg: Message) => browser.runtime.sendMessage(msg).catch(() => undefined);

    addEventListener(BLOCKED_EVENT, (e) => {
      const blocked = parseBlocked((e as CustomEvent).detail);
      if (blocked) void send({ type: 'blocked', ...blocked });
    });
    if (window !== window.top) return;

    const shown: Record<Kind, number> = { popup: 0, notification: 0 };
    const blockedToast = (kind: Kind, url?: string) => {
      const n = ++shown[kind];
      const text =
        kind === 'notification'
          ? t('blockedNotification')
          : n === 1
            ? t('blockedPopup')
            : t('blockedPopups', String(n));
      const allow = () =>
        void send({ type: 'allow', kind, allowed: true }).then(() =>
          showToast(t('allowedReload'), [{ label: t('reload'), run: () => location.reload() }]),
        );
      showToast(text, [
        ...(url ? [{ label: t('openIt'), run: () => void send({ type: 'open', url }) }] : []),
        { label: t('allowSite'), run: allow },
      ]);
    };
    browser.runtime.onMessage.addListener((msg: Message) => {
      if (msg.type === 'toast') blockedToast(msg.kind, msg.url);
    });

    const signals = new Set<Signal>();
    let rescued = false;
    const check = () => {
      if (rescued) return;
      const text = `${document.title}\n${document.body?.innerText ?? ''}`;
      if (!isScam(text, signals)) return;
      rescued = true;
      dispatchEvent(new CustomEvent(RESCUE_EVENT));
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      void send({ type: 'scam' });
      showRescue(
        () => void send({ type: 'leave' }),
        () => void send({ type: 'stay' }),
      );
    };
    addEventListener(SIGNAL_EVENT, (e) => {
      const s = (e as CustomEvent).detail as Signal;
      if (!SIGNALS.includes(s)) return;
      signals.add(s);
      check();
    });
    document.addEventListener('DOMContentLoaded', check);
    // Many fake warnings fill in their text after the page loaded.
    addEventListener('load', () => setTimeout(check, 1500));
  },
});
