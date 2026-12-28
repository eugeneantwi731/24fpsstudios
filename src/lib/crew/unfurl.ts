// What a link in a chat is about: the title, picture and words its page offers for sharing.
// The server reads the page, because a browser is not allowed to read another site.

export interface Card { title: string; text: string; image: string; site: string }

const BYTES = 400_000, HOPS = 3;

/** Only ordinary public web addresses: no other schemes, ports, sign-ins, numbers or local names. */
export function allowed(address: string): URL | null {
  let url: URL;
  try { url = new URL(address); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host.includes('.') || host.startsWith('[') || /^[\d.]+$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|arpa|test|invalid)$/.test(host)) return null;
  return url;
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
const plain = (s: string, max: number) => {
  const out = s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  }).replace(/\s+/g, ' ').trim();
  return out.length > max ? `${out.slice(0, max - 1).trimEnd()}…` : out;
};

/** The sharing details written in a page's head. */
export function read(html: string, url: URL): Card | null {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attr: Record<string, string> = {};
    for (const a of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) attr[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    const name = (attr.property || attr.name || '').toLowerCase();
    if (name && attr.content && !meta.has(name)) meta.set(name, attr.content);
  }
  const first = (...names: string[]) => names.map((n) => meta.get(n)).find(Boolean) ?? '';
  const title = plain(first('og:title', 'twitter:title') || /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] || '', 140);
  if (!title) return null;
  let image = '';
  const picture = first('og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src');
  if (picture) try {
    const at = new URL(plain(picture, 2000), url);
    if (at.protocol === 'https:' && allowed(at.href)) image = at.href;
  } catch { /* a picture address that makes no sense is left out */ }
  return { title, text: plain(first('og:description', 'twitter:description', 'description'), 220), image, site: plain(first('og:site_name'), 60) || url.hostname.replace(/^www\./, '') };
}

/** The start of the page, as text: the details are in its head, so the rest is never taken in. */
async function start(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, BYTES);
  const decoder = new TextDecoder();
  let html = '', size = 0;
  while (size < BYTES && !/<\/head>/i.test(html)) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    html += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return html;
}

export async function unfurl(address: string, get: typeof fetch = fetch): Promise<Card | null> {
  let url = allowed(address);
  for (let hop = 0; url && hop <= HOPS; hop++) {
    const res = await get(url.href, {
      redirect: 'manual', signal: AbortSignal.timeout(5000),
      headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)' },
    });
    // Every place a link leads on to is checked like the first.
    if (res.status >= 300 && res.status < 400) { const to = res.headers.get('location'); url = to ? allowed(new URL(to, url).href) : null; continue; }
    if (!res.ok || !/text\/html|application\/xhtml/i.test(res.headers.get('content-type') ?? '')) return null;
    return read(await start(res), url);
  }
  return null;
}

/** Kept for a day, so a chat that many people open reads each page once. */
export async function cardFor(env: any, address: string): Promise<Card | null> {
  if (!allowed(address) || address.length > 2000) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(address));
  const key = `unfurl:${[...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  const kept = await env?.SESSIONS?.get(key);
  if (kept) return JSON.parse(kept);
  const card = await unfurl(address).catch(() => null);
  await env?.SESSIONS?.put(key, JSON.stringify(card), { expirationTtl: card ? 86_400 : 600 });
  return card;
}
