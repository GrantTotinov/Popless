// Page world, top frame, every site, before any page script. Reports the tricks fake virus
// warnings use (signals) to the content script, which decides. After a "rescue" it disarms them.
import { RESCUE_EVENT, SIGNAL_EVENT, wrap } from '../lib/events';
import type { Signal } from '../lib/scam';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  world: 'MAIN',
  registration: 'runtime',
  main() {
    guardPage();
  },
});

type Keyboard = { lock(keys?: string[]): Promise<void>; unlock(): void };

function guardPage() {
  const dispatch = EventTarget.prototype.dispatchEvent;
  // Dispatch is synchronous: when it returns, the content script may already have rescued.
  const signal = (s: Signal) => dispatch.call(window, new CustomEvent(SIGNAL_EVENT, { detail: s }));
  const keyboard = (navigator as Navigator & { keyboard?: Keyboard }).keyboard;

  let rescued = false;
  addEventListener(RESCUE_EVENT, () => {
    rescued = true;
    keyboard?.unlock();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.exitPointerLock?.();
  });
  // Lets the user close the tab without a "Leave site?" dialog. Registered first, so it runs
  // before the page's own listeners and onbeforeunload.
  addEventListener(
    'beforeunload',
    (e) => {
      if (rescued) e.stopImmediatePropagation();
    },
    true,
  );

  /** Counts calls in a time window. */
  const burst = (limit: number, ms: number) => {
    const times: number[] = [];
    return () => {
      const now = Date.now();
      times.push(now);
      while (now - times[0]! > ms) times.shift();
      return times.length >= limit;
    };
  };

  const proto = Element.prototype as unknown as Record<string, unknown>;
  for (const name of ['requestFullscreen', 'webkitRequestFullscreen']) {
    wrap(
      proto,
      name,
      (request) =>
        function (this: Element, ...args: unknown[]) {
          if (this === document.documentElement || this === document.body) signal('fullscreen');
          if (rescued) return Promise.resolve();
          return (request as (...a: unknown[]) => unknown).apply(this, args);
        },
    );
  }

  const Kb = (window as unknown as { Keyboard?: { prototype: Keyboard } }).Keyboard;
  wrap(
    Kb?.prototype,
    'lock',
    (lock) =>
      function (this: Keyboard, keys?: string[]) {
        signal('keyboardLock');
        if (rescued) return Promise.resolve();
        return lock.call(this, keys);
      },
  );

  const manyDialogs = burst(3, 30_000);
  const quiet = { alert: undefined, confirm: false, prompt: null };
  for (const name of ['alert', 'confirm', 'prompt'] as const) {
    wrap(
      window as unknown as Record<string, unknown>,
      name,
      (dialog) =>
        function (this: Window, ...args: unknown[]) {
          if (manyDialogs()) signal('dialogs');
          if (rescued) return quiet[name];
          return (dialog as (...a: unknown[]) => unknown).apply(this, args);
        },
    );
  }

  const manyEntries = burst(5, 1000);
  wrap(
    History.prototype,
    'pushState',
    (push) =>
      function (this: History, ...args: Parameters<History['pushState']>) {
        if (manyEntries()) signal('history');
        if (rescued) return;
        return push.apply(this, args);
      },
  );
}
