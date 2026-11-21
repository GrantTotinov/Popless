import type { Kind } from './settings';

/** How much Popless blocked, ever. storage.local: never synced, never sent anywhere. */
export type Counts = Record<Kind | 'scam', number>;

export async function loadCounts(): Promise<Counts> {
  const { counts } = await browser.storage.local.get('counts');
  const c = (counts && typeof counts === 'object' ? counts : {}) as Record<string, unknown>;
  const n = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
  return { popup: n(c.popup), notification: n(c.notification), scam: n(c.scam) };
}

// ponytail: read-modify-write, two blocks in the same instant can count once.
export async function addCount(kind: keyof Counts): Promise<void> {
  const counts = await loadCounts();
  counts[kind]++;
  await browser.storage.local.set({ counts });
}
