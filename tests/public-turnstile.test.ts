import { describe, expect, it, vi } from 'vitest';
import { passesBotCheck } from '../src/lib/public/turnstile';

const says = (success: boolean) => vi.fn(async () => new Response(JSON.stringify({ success })));
const env = { TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET: 'secret' };

describe('the bot check', () => {
  it('lets everyone through until it is set up, or when the form has it off', async () => {
    expect(await passesBotCheck({}, {}, '', 'ip', says(false))).toBe(true);
    expect(await passesBotCheck(env, { bots: false }, '', 'ip', says(false))).toBe(true);
  });
  it('asks Cloudflare and believes the answer', async () => {
    expect(await passesBotCheck(env, {}, 't', 'ip', says(true))).toBe(true);
    expect(await passesBotCheck(env, {}, 't', 'ip', says(false))).toBe(false);
    expect(await passesBotCheck(env, {}, '', 'ip', says(true))).toBe(false);
  });
});
