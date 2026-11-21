/** What Popless blocks per site. Fake virus warnings are checked everywhere, with no allow list. */
export type Kind = 'popup' | 'notification';
export const KINDS: readonly Kind[] = ['popup', 'notification'];

/** storage.sync keys: one per list, because sync allows 8 KB per item. */
const KEYS = { popup: 'popupSites', notification: 'notificationSites' } as const;

// ponytail: ~300 hosts fit in one 8 KB sync item; the oldest drop off. Move to storage.local if
// someone really allows more.
export const MAX_SITES = 300;
const SITE = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/;

/** Whatever is in storage (nothing, garbage) as a clean list of hostnames. */
export function cleanSites(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const sites = raw.filter((s): s is string => typeof s === 'string' && SITE.test(s));
  return [...new Set(sites)].slice(-MAX_SITES);
}

/** Sites where the user turned blocking off for this kind. */
export async function allowedSites(kind: Kind): Promise<string[]> {
  const key = KEYS[kind];
  return cleanSites((await browser.storage.sync.get(key))[key]);
}

export async function setAllowed(kind: Kind, site: string, allowed: boolean): Promise<void> {
  const sites = (await allowedSites(kind)).filter((s) => s !== site);
  if (allowed) sites.push(site);
  await browser.storage.sync.set({ [KEYS[kind]]: cleanSites(sites) });
}
