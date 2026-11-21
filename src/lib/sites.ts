/** Hostname without a leading "www.", or '' when the URL has none (about:blank, data:, junk). */
export function siteOf(url: string, base?: string): string {
  try {
    return new URL(url, base).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Same site, or one is a subdomain of the other (example.com and shop.example.com). */
export function sameSite(a: string, b: string): boolean {
  return a !== '' && b !== '' && (a === b || a.endsWith('.' + b) || b.endsWith('.' + a));
}

/** The URL if it is http(s), else undefined. URLs from pages are untrusted: never open others. */
export function webUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

const IP = /^[\d.]+$|^\[/;

/** Match patterns for a site and its subdomains (IP addresses have none). */
export function sitePatterns(sites: readonly string[]): string[] {
  return sites.map((s) => (IP.test(s) ? `*://${s}/*` : `*://*.${s}/*`));
}
