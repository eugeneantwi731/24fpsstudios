// One-time links for invites and password resets. Only a hash is stored.

export type TokenKind = 'invite' | 'reset';

const LIFETIME: Record<TokenKind, number> = { invite: 7 * 86400_000, reset: 3600_000 };

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A new link token. Earlier unused links of the same kind stop working. */
export async function issueToken(db: any, adminId: string, kind: TokenKind, now = new Date()): Promise<string> {
  const raw = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');
  await db.from('account_tokens').update({ used_at: now.toISOString() }).eq('admin_id', adminId).eq('kind', kind).is('used_at', null);
  const { error } = await db.from('account_tokens').insert({
    admin_id: adminId,
    kind,
    token_hash: await sha256(raw),
    expires_at: new Date(now.getTime() + LIFETIME[kind]).toISOString(),
    used_at: null,
  });
  if (error) throw new Error(error.message);
  return raw;
}

/** Every unused link for a person stops working, apart from one kind if asked. */
export async function voidTokens(db: any, adminId: string, keep?: TokenKind, now = new Date()): Promise<void> {
  let query = db.from('account_tokens').update({ used_at: now.toISOString() }).eq('admin_id', adminId).is('used_at', null);
  if (keep) query = query.neq('kind', keep);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

/** Spends a token. Null when it is unknown, already used or expired. */
export async function useToken(db: any, raw: string, kind: TokenKind, now = new Date()): Promise<{ adminId: string } | null> {
  // One statement, so two requests cannot both spend it.
  const { data, error } = await db
    .from('account_tokens')
    .update({ used_at: now.toISOString() })
    .eq('token_hash', await sha256(raw))
    .eq('kind', kind)
    .is('used_at', null)
    .gt('expires_at', now.toISOString())
    .select('admin_id')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { adminId: data.admin_id } : null;
}

/** Whether a link still works, without spending it. For showing the right screen. */
export async function peekToken(db: any, raw: string, kind: TokenKind, now = new Date()): Promise<{ adminId: string } | null> {
  const { data, error } = await db
    .from('account_tokens')
    .select('admin_id')
    .eq('token_hash', await sha256(raw))
    .eq('kind', kind)
    .is('used_at', null)
    .gt('expires_at', now.toISOString())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { adminId: data.admin_id } : null;
}
