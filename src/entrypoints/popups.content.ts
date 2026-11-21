// Page world, every frame, before any page script. Registered by the background script with the
// user's allowed sites excluded. Blocks windows and tabs the user did not ask for.
import { BLOCKED_EVENT, wrap } from '../lib/events';
import { sameSite, siteOf } from '../lib/sites';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  world: 'MAIN',
  registration: 'runtime',
  main() {
    guardPopups();
  },
});

/** Elements whose click may open a window: OAuth, payment and share buttons do. */
const BUTTON =
  'button, input[type=button], input[type=submit], input[type=image], [role=button], [role=link], [role=menuitem]';
const LINK = 'a[href], area[href]';
type Link = HTMLAnchorElement | HTMLAreaElement;

function guardPopups() {
  const dispatch = EventTarget.prototype.dispatchEvent;
  const report = (url: string) =>
    dispatch.call(
      window,
      new CustomEvent(BLOCKED_EVENT, { detail: JSON.stringify({ kind: 'popup', url }) }),
    );

  // What the user last pressed. Capture phase on window runs before any page listener.
  let pressed: Element | null = null;
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'keydown']) {
    addEventListener(
      type,
      (e) => {
        if (!e.isTrusted) return;
        const target = e.composedPath()[0];
        pressed = target instanceof Element ? target : null;
      },
      true,
    );
  }

  const opacity = (el: Element) => {
    let o = 1;
    for (let e: Element | null = el; e; e = e.parentElement)
      o *= Number(getComputedStyle(e).opacity);
    return o;
  };
  const hidden = (el: Element) => opacity(el) < 0.1;
  const coversPage = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width * r.height >= 0.5 * innerWidth * innerHeight;
  };
  const newWindow = (target: string) =>
    !['', '_self', '_parent', '_top'].includes(target.toLowerCase());
  const opensWindow = (a: Link) =>
    !a.hasAttribute('download') &&
    newWindow(a.target || document.querySelector('base[target]')?.getAttribute('target') || '');
  const here = () => siteOf(location.href);

  /**
   * Did the user just click something that is expected to open this URL in a new window?
   * A link: only its own site (or this one). A button: anything (sign-in and payment windows).
   * Anything else (the page, a video, an invisible layer): no.
   */
  // ponytail: ad scripts listening on a real button still get through. Per-network rules would
  // catch them, but need a maintained list.
  const expected = (url: string): boolean => {
    if (navigator.userActivation && !navigator.userActivation.isActive) return false;
    const el = pressed;
    if (!el?.isConnected || hidden(el)) return false;
    const link = el.closest<Link>(LINK);
    if (link) {
      const site = siteOf(url);
      return sameSite(site, siteOf(link.href)) || sameSite(site, here());
    }
    return el.closest(BUTTON) !== null;
  };

  const open = window.open;
  const guardedOpen = function (
    this: Window,
    url?: string | URL,
    target?: string,
    features?: string,
  ) {
    let href = 'about:blank';
    try {
      if (url !== undefined && String(url) !== '') href = new URL(url, location.href).href;
    } catch {
      return open.call(this, url, target, features); // invalid URL: let the browser throw
    }
    if (!newWindow(target ?? '_blank') || expected(href))
      return open.call(this, url, target, features);
    report(href);
    return null; // what a blocked window.open returns
  };
  window.open = guardedOpen;

  // A new, empty iframe has its own window.open. Ad scripts use it to get around the one above.
  // ponytail: window.frames[i] and window[i] still reach an unguarded frame until its document
  // loads and this script runs in it (matchOriginAsFallback).
  for (const prop of ['contentWindow', 'contentDocument'] as const) {
    const desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, prop);
    if (!desc?.get) continue;
    const get = desc.get;
    Object.defineProperty(HTMLIFrameElement.prototype, prop, {
      ...desc,
      get(this: HTMLIFrameElement) {
        const value = get.call(this) as Window | Document | null;
        try {
          const w = value && ('defaultView' in value ? value.defaultView : value);
          if (w && w.open !== guardedOpen) w.open = guardedOpen;
        } catch {
          // cross-origin frame: its own copy of this script guards it
        }
        return value;
      },
    });
  }

  // Invisible or page-sized links over the content ("click anywhere" ads). Real, visible links
  // always work.
  addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted) return; // synthetic clicks are checked below
      const a = (e.composedPath()[0] as Element | undefined)?.closest?.<Link>(LINK);
      if (!a || !opensWindow(a) || sameSite(siteOf(a.href), here())) return;
      if (hidden(a) || coversPage(a)) {
        e.preventDefault();
        report(a.href);
      }
    },
    true,
  );

  // Links clicked by a script: link.click() or dispatchEvent(new MouseEvent('click')).
  // ponytail: form.submit() into a new window is not covered.
  const blockedLink = (el: unknown): boolean => {
    const a = el instanceof Element ? el.closest<Link>(LINK) : null;
    if (!a || !opensWindow(a) || expected(a.href)) return false;
    report(a.href);
    return true;
  };
  wrap(
    HTMLElement.prototype,
    'click',
    (click) =>
      function (this: HTMLElement) {
        if (!blockedLink(this)) click.call(this);
      },
  );
  wrap(
    EventTarget.prototype,
    'dispatchEvent',
    (original) =>
      function (this: EventTarget, event: Event) {
        if (event.type === 'click' && blockedLink(this)) return false;
        return original.call(this, event);
      },
  );
}
