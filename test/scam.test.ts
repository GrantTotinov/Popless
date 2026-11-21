import { describe, expect, it } from 'vitest';
import { hasPhone, isScam, type Signal } from '../src/lib/scam';

const none = new Set<Signal>();
const signals = (...s: Signal[]) => new Set(s);

// Text of typical fake warnings (collected from public scam reports, numbers replaced).
const MICROSOFT = `Windows Defender Security Center
Access to this PC has been blocked for security reasons.
Your computer has alerted us that it has been infected with a Trojan Spyware. The following data
has been compromised: Email Credentials, Banking Passwords, Facebook Login, Pictures & Documents.
Call Microsoft Support: +1-888-555-0123 (Toll Free)
Closing this window will put your personal information at risk.`;
const APPLE = `Apple Security Alert. Your iPhone has been hacked! Pornographic virus detected.
Do not close this page. Call Apple Support now: (844) 555-0199`;
const WEAK = `Security warning. Virus found on your PC. Contact the technician: 1 800 555 0147`;

// Legit pages that use the same words.
const NORTON = `Contact Norton Support. Get help removing a virus or malware from your device.
Call us at 1-855-555-0100, Monday to Friday. If your computer is infected, run a full scan first.`;
const ARTICLE = `How to spot a tech support scam. Scammers show a pop-up saying your computer has been
locked or has been infected, with an error code and a number like 1-888-555-0123 to call Microsoft.
Do not call it. ${'Microsoft never shows phone numbers in error messages. '.repeat(100)}`;

describe('fake virus warnings', () => {
  it('finds phone numbers, not dates or long IDs', () => {
    for (const phone of ['+1-888-555-0123', '(844) 555-0199', '0800 123 4567', '+49 800 1234567']) {
      expect(hasPhone(phone), phone).toBe(true);
    }
    for (const other of [
      '2026-11-21',
      'Order 12345678901234567890',
      '1\n800\n555\n0147',
      '$1,299.99',
    ]) {
      expect(hasPhone(other), other).toBe(false);
    }
  });

  it('recognizes typical fake warnings from their text alone', () => {
    expect(isScam(MICROSOFT, none)).toBe(true);
    expect(isScam(APPLE, none)).toBe(true);
  });

  it('needs page behaviour when the text is weaker', () => {
    expect(isScam(WEAK, none)).toBe(false);
    expect(isScam(WEAK, signals('dialogs'))).toBe(true);
    expect(isScam(WEAK, signals('fullscreen'))).toBe(true);
  });

  it('leaves legit support pages and articles alone', () => {
    expect(isScam(NORTON, none)).toBe(false);
    expect(isScam(ARTICLE, none)).toBe(false);
  });

  it('catches the full screen takeover even without readable text', () => {
    expect(isScam('', signals('keyboardLock', 'fullscreen', 'dialogs'))).toBe(true);
    // Cloud gaming and remote desktop sites lock the keyboard in fullscreen.
    expect(isScam('Play now', signals('keyboardLock', 'fullscreen'))).toBe(false);
  });

  it('needs a phone number', () => {
    expect(isScam(MICROSOFT.replace(/\+1-888-555-0123/, ''), signals('dialogs'))).toBe(false);
  });
});
