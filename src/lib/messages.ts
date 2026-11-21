import { KINDS, type Kind } from './settings';
import { webUrl } from './sites';

export type Message =
  /** Content script (any frame) -> background: something was blocked. */
  | { type: 'blocked'; kind: Kind; url?: string }
  /** Background -> content script in the top frame: show the "blocked" message. */
  | { type: 'toast'; kind: Kind; url?: string }
  /**
   * Toast or toolbar popup -> background: turn blocking of this kind off (allowed) or back on.
   * The toast's site is its tab's site; the toolbar popup names it. Replies when applied.
   */
  | { type: 'allow'; kind: Kind; allowed: boolean; site?: string }
  /** Toast -> background: open the blocked pop-up in a new tab. */
  | { type: 'open'; url: string }
  /** Content script -> background: the page is a fake virus warning (mutes the tab). */
  | { type: 'scam' }
  /** Warning screen -> background: close the tab and open the safe page. */
  | { type: 'leave' }
  /** Warning screen -> background: the user wants to see the page (unmutes the tab). */
  | { type: 'stay' };

export const isKind = (k: unknown): k is Kind => KINDS.includes(k as Kind);

/** The detail of a BLOCKED_EVENT. Pages can send it too, so check everything. */
export function parseBlocked(detail: unknown): { kind: Kind; url?: string } | undefined {
  try {
    const { kind, url } = JSON.parse(String(detail)) as { kind?: unknown; url?: unknown };
    return isKind(kind) ? { kind, url: webUrl(url) } : undefined;
  } catch {
    return undefined;
  }
}
