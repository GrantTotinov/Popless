// The messages Popless shows inside web pages: the "blocked" toast and the fake warning screen.
// Closed shadow roots: page styles and scripts cannot reach in (e2e builds open them for tests).
import { t } from './i18n';

const MODE: ShadowRootMode = import.meta.env.MODE === 'e2e' ? 'open' : 'closed';

const BASE_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
button { font: inherit; cursor: pointer; border-radius: 8px; }
button:focus-visible { outline: 3px solid #5eead4; outline-offset: 2px; }
`;

function mount(css: string, hostStyle = ''): ShadowRoot {
  const host = document.createElement('popless-ui');
  host.style.cssText = `all: initial !important; ${hostStyle}`;
  const root = host.attachShadow({ mode: MODE });
  root.innerHTML = `<style>${BASE_CSS}${css}</style>`;
  document.documentElement.append(host);
  return root;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

export interface Action {
  label: string;
  run: () => void;
}

const TOAST_CSS = `
.toast { display: grid; gap: 8px; width: 320px; max-width: calc(100vw - 24px); padding: 12px 14px;
  border-radius: 12px; background: #ffffff; color: #1b1f23; border: 1px solid #d9dee3;
  box-shadow: 0 8px 28px rgba(0,0,0,.18); font-size: 14px; line-height: 1.4; }
.head { display: flex; justify-content: space-between; align-items: start; gap: 8px; }
.actions { display: flex; flex-wrap: wrap; gap: 6px; }
.actions button { padding: 5px 10px; border: 1px solid #0f766e; background: #0f766e; color: #fff; }
.actions button + button { background: transparent; color: #0f766e; }
.close { border: 0; background: none; color: inherit; font-size: 18px; line-height: 1; padding: 0 2px; }
@media (prefers-color-scheme: dark) {
  .toast { background: #212428; color: #e8eaed; border-color: #34383d; }
  .actions button { border-color: #5eead4; background: #5eead4; color: #042f2e; }
  .actions button + button { background: transparent; color: #5eead4; }
}
`;
const TOAST_MS = 10_000;

let toast:
  { root: ShadowRoot; box: HTMLElement; timer?: ReturnType<typeof setTimeout> } | undefined;

/** Shows (or replaces) the toast in the top right corner. It hides after 10 s unless hovered. */
export function showToast(text: string, actions: Action[]): void {
  if (!toast) {
    const root = mount(
      TOAST_CSS,
      'position: fixed !important; top: 12px !important; right: 12px !important; z-index: 2147483647 !important;',
    );
    const box = el('div', '', 'toast');
    box.setAttribute('role', 'status');
    root.append(box);
    toast = { root, box };
    box.addEventListener('mouseenter', () => clearTimeout(toast?.timer));
    box.addEventListener('mouseleave', () => hideLater());
  }
  const { box } = toast;
  const close = el('button', '×', 'close');
  close.setAttribute('aria-label', t('close'));
  close.addEventListener('click', hideToast);
  const head = el('div', '', 'head');
  head.append(el('span', text, 'text'), close);
  const row = el('div', '', 'actions');
  for (const a of actions) {
    const b = el('button', a.label);
    b.addEventListener('click', a.run);
    row.append(b);
  }
  box.replaceChildren(head, ...(actions.length ? [row] : []));
  box.hidden = false;
  hideLater();
}

function hideLater() {
  if (!toast) return;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(hideToast, TOAST_MS);
}

function hideToast() {
  if (toast) toast.box.hidden = true;
}

const RESCUE_CSS = `
dialog { width: min(640px, calc(100vw - 32px)); padding: 32px; border: 0; border-radius: 16px;
  background: #ffffff; color: #1b1f23; font-size: 20px; line-height: 1.45; }
dialog::backdrop { background: rgba(127, 17, 17, .92); }
h1 { margin: 0 0 16px; font-size: 32px; line-height: 1.2; color: #b3261e; }
p { margin: 0 0 16px; }
.leave { display: block; width: 100%; margin: 24px 0 12px; padding: 16px; font-size: 22px; font-weight: 600;
  border: 0; background: #0f766e; color: #fff; }
.stay { border: 0; background: none; padding: 4px 0; color: #5b6570; font-size: 15px; text-decoration: underline; }
.by { margin: 16px 0 0; font-size: 13px; color: #5b6570; }
@media (prefers-color-scheme: dark) {
  dialog { background: #17191c; color: #e8eaed; }
  h1 { color: #f2b8b5; }
  .stay, .by { color: #a0a8b0; }
}
`;

/** Full-screen "this is a scam" screen, above everything the page shows (top layer). */
export function showRescue(leave: () => void, stay: () => void): void {
  const root = mount(RESCUE_CSS);
  const dialog = el('dialog');
  dialog.setAttribute('aria-labelledby', 'popless-title');
  const title = el('h1', t('rescueTitle'));
  title.id = 'popless-title';
  const leaveButton = el('button', t('rescueLeave'), 'leave');
  leaveButton.addEventListener('click', leave);
  const stayButton = el('button', t('rescueStay'), 'stay');
  stayButton.addEventListener('click', () => {
    stay();
    dialog.close();
  });
  dialog.append(
    title,
    el('p', t('rescueText')),
    el('p', t('rescueAdvice')),
    leaveButton,
    stayButton,
    el('p', t('rescueBy'), 'by'),
  );
  root.append(dialog);
  dialog.addEventListener('close', () => root.host.remove());
  dialog.showModal();
  leaveButton.focus();
}
