import { describe, expect, it } from 'vitest';
import { cleanSites, MAX_SITES } from '../src/lib/settings';
import { parseBlocked } from '../src/lib/messages';
import { sameSite, siteOf, sitePatterns, webUrl } from '../src/lib/sites';

describe('sites', () => {
  it('drops www and handles junk', () => {
    expect(siteOf('https://www.example.com/a?b')).toBe('example.com');
    expect(siteOf('/path', 'http://127.0.0.1:8080/')).toBe('127.0.0.1');
    expect(siteOf('about:blank')).toBe('');
    expect(siteOf('not a url')).toBe('');
  });

  it('treats subdomains as the same site, but not look-alikes', () => {
    expect(sameSite('example.com', 'shop.example.com')).toBe(true);
    expect(sameSite('shop.example.com', 'example.com')).toBe(true);
    expect(sameSite('example.com', 'badexample.com')).toBe(false);
    expect(sameSite('', '')).toBe(false);
  });

  it('only lets http(s) URLs through', () => {
    expect(webUrl('https://example.com/x')).toBe('https://example.com/x');
    for (const bad of ['javascript:alert(1)', 'chrome://settings', 'file:///c:/', 'data:,x', 42]) {
      expect(webUrl(bad)).toBeUndefined();
    }
  });

  it('builds match patterns', () => {
    expect(sitePatterns(['example.com', '127.0.0.1', '[::1]'])).toEqual([
      '*://*.example.com/*',
      '*://127.0.0.1/*',
      '*://[::1]/*',
    ]);
  });

  it('cleans stored site lists', () => {
    expect(cleanSites(undefined)).toEqual([]);
    expect(cleanSites(['a.com', 'a.com', 'B.com', '*://x/*', 7, 'shop.a.com'])).toEqual([
      'a.com',
      'shop.a.com',
    ]);
    const many = Array.from({ length: MAX_SITES + 5 }, (_, i) => `s${i}.com`);
    expect(cleanSites(many)).toEqual(many.slice(5)); // the oldest drop off
  });

  it('checks blocked events from pages', () => {
    expect(parseBlocked('{"kind":"popup","url":"https://ad.example/"}')).toEqual({
      kind: 'popup',
      url: 'https://ad.example/',
    });
    expect(parseBlocked('{"kind":"popup","url":"javascript:alert(1)"}')).toEqual({
      kind: 'popup',
      url: undefined,
    });
    expect(parseBlocked('{"kind":"scam"}')).toBeUndefined();
    expect(parseBlocked('{')).toBeUndefined();
    expect(parseBlocked(null)).toBeUndefined();
  });
});
