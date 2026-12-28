// The app pages carry about two megabytes of design and code that are the same for
// everyone. Sent as files of their own, the browser keeps them, and opening or
// refreshing a page fetches only the screen and the data. A file is named after
// what is in it, so a changed one is fetched afresh.

export interface AppFile { type: string; body: string }

const files = new Map<string, AppFile>();
const TYPES = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8' };

function fingerprint(text: string): string {
  let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x1000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return [a, b, text.length].map((n) => (n >>> 0).toString(36)).join('');
}

/** Keeps one file and says what to call it. */
export function keepFile(kind: keyof typeof TYPES, body: string): string {
  const name = `${fingerprint(body)}.${kind}`;
  files.set(name, { type: TYPES[kind], body });
  return name;
}

export const appFile = (name: string) => files.get(name);

/** A script that does not arrive shows "That did not load" rather than half a page. */
export const scriptTag = (src: string) => `<script src="${src}" onerror="window.__bootFail&&__bootFail()"></script>`;

/** Puts each large script and style in a file under `base`. Comments and whatever holds a person's data stay in the page. */
export function externalise(page: string, base: string): string {
  return page.replace(/<!--[\s\S]*?-->|<(script|style)>([\s\S]*?)<\/\1>|<script [^>]*>[\s\S]*?<\/script>/g, (whole, tag: string | undefined, body: string) => {
    if (!tag || body.length < 2000 || /\/\*(DATA|CREW)\*\//.test(body)) return whole;
    return tag === 'script' ? scriptTag(base + keepFile('js', body)) : `<link rel="stylesheet" href="${base + keepFile('css', body)}">`;
  });
}

/** A kept file, to be held by the browser for a year. `who` is "private" for files behind a sign-in. */
export function sendFile(name: string, who: 'public' | 'private'): Response {
  const file = appFile(name);
  if (!file) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(file.body, { headers: { 'Content-Type': file.type, 'Cache-Control': `${who}, max-age=31536000, immutable`, 'X-Content-Type-Options': 'nosniff' } });
}
