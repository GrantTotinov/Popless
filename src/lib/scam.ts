// Recognizes fake virus warnings ("Your computer is infected, call Microsoft at ...").
// Pure functions: the content script feeds them the visible text and the page's behaviour.

/** Behaviour reported by the page-world guard (guard.content.ts). */
export type Signal =
  /** The page put the whole document in fullscreen (videos fullscreen a player, not the page). */
  | 'fullscreen'
  /** Keyboard Lock API: keeps Esc from leaving fullscreen. */
  | 'keyboardLock'
  /** Three or more alert/confirm/prompt dialogs within 30 seconds. */
  | 'dialogs'
  /** Five or more history entries within a second: breaks the Back button. */
  | 'history';
export const SIGNALS: readonly Signal[] = ['fullscreen', 'keyboardLock', 'dialogs', 'history'];

// Words are matched as lower-case substrings. The page also needs a phone number, so a single
// word in a news article or a forum post is not enough.
// TODO(i18n milestone): add the alarm phrases in the other listing languages.
const THREATS = [
  'virus',
  'vírus',
  'virüs',
  'wirus',
  'вирус',
  'trojan',
  'spyware',
  'malware',
  'adware',
  'ransomware',
  'infected',
  'hacked',
  'hacker',
  'firewall',
  'security alert',
  'security warning',
];
/** Phrases that legit support pages rarely use, but fake warnings almost always do. */
const ALARMS = [
  'has been blocked',
  'has been locked',
  'been suspended',
  'been disabled',
  'been infected',
  'been compromised',
  'been hacked',
  'is infected',
  'are infected',
  'do not shut down',
  'do not restart',
  'do not close',
  "don't close",
  'error code',
  'pornographic',
  'call immediately',
  'call now',
  'unauthorized access',
  'suspicious activity',
  'identity theft',
  'at risk',
];
const BRANDS = [
  'microsoft',
  'windows',
  'apple',
  'macos',
  'icloud',
  'defender',
  'norton',
  'mcafee',
  'avast',
  'geek squad',
];
const CALLS = [
  'call',
  'toll free',
  'toll-free',
  'helpline',
  'technician',
  'support',
  'anrufen',
  'appelez',
  'llame',
  'ligue',
  'chiama',
  'zadzwoń',
  'обадете',
  'arayın',
  'sunați',
];

// 9 to 15 digits with at most two separators between them, not part of a longer number.
// No line breaks inside: numbers on separate lines are not one phone number.
const PHONE = /(?<!\d)\+?\(?\d(?:[ \u00a0.()/-]{0,2}\d){8,14}(?![ \u00a0.()/-]{0,2}\d)/;

/** Fake warnings are short pages. Articles about them are long. */
const SHORT_PAGE = 4000;

const count = (text: string, words: readonly string[]) =>
  words.filter((w) => text.includes(w)).length;

export function hasPhone(text: string): boolean {
  return PHONE.test(text);
}

/** Is this page a fake virus warning? text: the page title and its visible text. */
export function isScam(text: string, signals: ReadonlySet<Signal>): boolean {
  // Only a hostile page locks the keyboard, takes over the screen and loops dialogs.
  if (signals.has('keyboardLock') && signals.has('fullscreen') && signals.has('dialogs')) {
    return true;
  }
  const t = text.toLowerCase();
  if (!hasPhone(t) || (count(t, BRANDS) === 0 && count(t, CALLS) === 0)) return false;
  const alarms = count(t, ALARMS);
  if (signals.size > 0 && alarms + count(t, THREATS) >= 2) return true;
  // ponytail: word lists, not a classifier. Short page + 2 alarm phrases + phone has had no
  // false positives on the test pages; real-world misses go into test/scam.test.ts.
  return alarms >= 2 && t.length < SHORT_PAGE;
}
