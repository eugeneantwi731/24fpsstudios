import { describe, expect, it } from 'vitest';
import { build, KINDS } from '../../src/lib/crew/mail';
import { b64, encrypt, unb64 } from '../../src/lib/crew/push';
import { stillOwed } from '../../src/lib/crew/events';

describe('emails', () => {
  it('builds every kind from its own words, never leaking markup from what people typed', () => {
    expect(KINDS.length).toBe(33);
    for (const kind of KINDS) {
      const made = build(kind, { first: 'Ama', by: '<b>x</b>', title: 'Walk', lines: ['a'], count: 1, words: '<script>' });
      expect(made.subject).toBeTruthy();
      expect(made.html).not.toContain('<script>');
    }
    expect(build('challenge', { title: 'Walk' }).html).toContain('/settings?off=challenges');
    expect(build('pw-changed', {}).html).toContain('cannot be turned off');
    expect(build('pw-changed', {}).from).toBe('accounts@24fpsstudios.com');
  });
});

describe('push', () => {
  it('locks a message so the browser it was made for can read it', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const body = await encrypt({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: b64(pub), auth: b64(auth) } }, 'hello');
    const salt = body.slice(0, 16), theirs = body.slice(21, 21 + body[20]);
    const hkdf = async (s: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info } as any, await crypto.subtle.importKey('raw', ikm as any, 'HKDF', false, ['deriveBits']), n * 8));
    const text = new TextEncoder();
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) } as any, pair.privateKey, 256));
    const ikm = await hkdf(auth, shared, new Uint8Array([...text.encode('WebPush: info\0'), ...pub, ...theirs]), 32);
    const key = await crypto.subtle.importKey('raw', (await hkdf(salt, ikm, text.encode('Content-Encoding: aes128gcm\0'), 16)) as any, 'AES-GCM', false, ['decrypt']);
    const out = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: (await hkdf(salt, ikm, text.encode('Content-Encoding: nonce\0'), 12)) as any }, key, body.slice(21 + body[20])));
    expect(new TextDecoder().decode(out.slice(0, -1))).toBe('hello');
    expect(unb64(b64(pub))).toEqual(pub);
  });
});

describe('dues sums', () => {
  it('counts weeks, weeks off and only confirmed money', () => {
    const p = { id: 1, kind: 'weekly', amount: 5, due: '2026-12-04', off: ['2026-12-11'] };
    const books = { pays: [{ pid: 1, m: 7, amount: 5 }, { pid: 1, m: 7, amount: 5, wait: true }] };
    expect(stillOwed(books, p, 7, new Date('2026-12-26T00:00:00Z'))).toBe(10);
  });
});
