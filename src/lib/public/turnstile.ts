/** Cloudflare Turnstile. Does nothing until both keys are set in Cloudflare. */
export async function passesBotCheck(env: any, form: any, token: string, ip: string, ask: typeof fetch = fetch): Promise<boolean> {
  if (!env?.TURNSTILE_SECRET || !env?.TURNSTILE_SITE_KEY || form?.bots === false) return true;
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  body.append('remoteip', ip);
  try {
    const res = await ask('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    return ((await res.json()) as any).success === true;
  } catch {
    return false;
  }
}
