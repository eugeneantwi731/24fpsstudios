// Web push, using only what Cloudflare already has. Needs two secrets, VAPID_PUBLIC_KEY
// and VAPID_PRIVATE_KEY; until they are set, nothing is offered or sent.

import { changeRow, readRow } from '../admin/access';

export interface Subscription { endpoint: string; keys: { p256dh: string; auth: string } }
const key = (id: string) => `push:${id}`;
const enc = new TextEncoder();

export const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

export const pushReady = (env: any) => !!(env?.VAPID_PUBLIC_KEY && env?.VAPID_PRIVATE_KEY);

/** Only real push services are ever called, never an address someone made up. */
const HOSTS = /(^|\.)(push\.services\.mozilla\.com|fcm\.googleapis\.com|push\.apple\.com|notify\.windows\.com)$/;
export function validSubscription(s: any): s is Subscription {
  try {
    const url = new URL(s.endpoint);
    return url.protocol === 'https:' && HOSTS.test(url.hostname) && unb64(s.keys.p256dh).length === 65 && unb64(s.keys.auth).length === 16;
  } catch { return false; }
}

export const listSubscriptions = async (db: any, id: string): Promise<Subscription[]> => (await readRow(db, key(id))) ?? [];
export const saveSubscription = (db: any, id: string, s: Subscription) =>
  changeRow(db, key(id), (list: Subscription[] | undefined) => [...(list ?? []).filter((x) => x.endpoint !== s.endpoint), { endpoint: s.endpoint, keys: s.keys }].slice(-6));
export const dropSubscription = (db: any, id: string, endpoint: string) =>
  changeRow(db, key(id), (list: Subscription[] | undefined) => (list ?? []).filter((x) => x.endpoint !== endpoint));

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number) {
  const base = await crypto.subtle.importKey('raw', ikm as any, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info } as any, base, length * 8));
}

/** The message, locked so only that browser can read it (RFC 8291). */
export async function encrypt(sub: Subscription, text: string): Promise<Uint8Array> {
  const theirs = unb64(sub.keys.p256dh), auth = unb64(sub.keys.auth);
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const myPublic = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirKey = await crypto.subtle.importKey('raw', theirs as any, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey } as any, mine.privateKey, 256));
  const ikm = await hkdf(auth, shared, join(enc.encode('WebPush: info\0'), theirs, myPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek as any, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce } as any, aes, join(enc.encode(text), new Uint8Array([2])) as any));
  return join(salt, new Uint8Array([0, 0, 16, 0, myPublic.length]), myPublic, sealed);
}

/** Proof that the message comes from us (RFC 8292). */
export async function vapid(env: any, endpoint: string, now = Date.now()) {
  const pub = unb64(env.VAPID_PUBLIC_KEY);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64(pub.slice(1, 33)), y: b64(pub.slice(33, 65)), d: env.VAPID_PRIVATE_KEY };
  const signer = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (v: object) => b64(enc.encode(JSON.stringify(v)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: 'mailto:info@24fpsstudios.com' })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, enc.encode(unsigned));
  return `vapid t=${unsigned}.${b64(signature)}, k=${env.VAPID_PUBLIC_KEY}`;
}

export async function push(env: any, db: any, id: string, message: { title: string; url: string; body?: string; conv?: number }, send: typeof fetch = fetch): Promise<void> {
  if (!pushReady(env)) return;
  for (const sub of await listSubscriptions(db, id)) {
    if (!validSubscription(sub)) continue;
    try {
      const res = await send(sub.endpoint, {
        method: 'POST',
        headers: { Authorization: await vapid(env, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400' },
        body: (await encrypt(sub, JSON.stringify(message))) as any,
      });
      // The browser has stopped listening.
      if (res.status === 404 || res.status === 410) await dropSubscription(db, id, sub.endpoint);
    } catch (err) {
      console.error('[push]', err);
    }
  }
}
