// Creates one account per role in the TEST database. Running it again resets them.
//   node --env-file=.env.test scripts/seed-test.mjs
import { pathToFileURL } from 'node:url';
import { webcrypto as crypto } from 'node:crypto';

export function assertTestUrl(url) {
  if (!url) throw new Error('Set TEST_SUPABASE_URL (see .env.example).');
  if (url.includes('nxhtannzwwrlgfgdxnvw')) throw new Error('That is the live database. Refusing.');
}

// Same format as src/lib/auth.ts.
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  const hex = (b) => Buffer.from(b).toString('hex');
  return `${hex(salt)}:${hex(bits)}`;
}

async function seed() {
  const url = process.env.TEST_SUPABASE_URL;
  const key = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
  assertTestUrl(url);
  if (!key) throw new Error('Set TEST_SUPABASE_SERVICE_ROLE_KEY (see .env.example).');
  for (const role of ['main_admin', 'admin', 'editor']) {
    const username = `test_${role}`;
    const password = Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString('base64url');
    const res = await fetch(`${url}/rest/v1/admin_users?on_conflict=username`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ username, name: `Test ${role.replace('_', ' ')}`, email: `${username}@example.test`, role, password_hash: await hashPassword(password) }),
    });
    if (!res.ok) throw new Error(`${username}: ${res.status} ${await res.text()}`);
    console.log(`${username}  ${password}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed().catch((e) => { console.error(e.message); process.exit(1); });
}
