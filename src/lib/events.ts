// DOM events between the page-world guards (MAIN) and the content script (ISOLATED).
// Details are strings: they cross worlds the same way in Chrome and Firefox.
// Pages can send these too. That only lets a page show Popless messages on itself.

/** MAIN -> content script. detail: JSON {kind, url?}. */
export const BLOCKED_EVENT = 'popless:blocked';
/** MAIN (top frame) -> content script. detail: a Signal. */
export const SIGNAL_EVENT = 'popless:signal';
/** Content script -> MAIN: the page is a fake warning, stop its dialogs, fullscreen and key lock. */
export const RESCUE_EVENT = 'popless:rescue';

/** Wraps obj[key] if it is a function. Page-world guards use it before any page script runs. */
export function wrap<T extends object, K extends keyof T>(
  obj: T | undefined,
  key: K,
  make: (original: T[K]) => T[K],
): void {
  if (obj && typeof obj[key] === 'function') obj[key] = make(obj[key]);
}
