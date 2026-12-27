// Changing the sign-in email. Nothing moves until the link sent to the new address is used.

import { verifyPassword } from '../auth';
import { findByEmail, getAccount, newSecret, sha256, listAccounts, updateAccount } from './accounts';

const HOURS = 24;
type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

async function must(query: any) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

export async function requestEmailChange(db: any, id: string, email: string, password: string, now = new Date()):
  Promise<{ ok: true; token: string; to: string; from: string } | Fail> {
  const account = await getAccount(db, id);
  if (!account) return fail('Sign in again.');
  const to = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return fail('This email address does not look right.');
  if (to === account.email) return fail('That is already your sign-in email.');
  // A stolen session must not be enough to take the account.
  if (!account.passwordHash) return fail('Set a password first, then change your email.');
  if (!(await verifyPassword(password, account.passwordHash))) return fail('That is not your current password.');
  // Coordinators are recognised by their admin email, so moving one side alone would lock them out of their tools.
  const admins = await must(db.from('admin_users').select('email'));
  if ((admins ?? []).some((u: any) => String(u.email ?? '').toLowerCase() === account.email)) return fail('This account is also an admin sign-in, so its email cannot be changed here.');
  if (await findByEmail(db, to)) return fail('Another account already uses that email.');
  const token = newSecret();
  await updateAccount(db, id, { emailChange: { to, hash: await sha256(token), expires: new Date(now.getTime() + HOURS * 3_600_000).toISOString(), version: account.sessionVersion } });
  return { ok: true, token, to, from: account.email };
}

export async function openEmailChange(db: any, token: string, now = new Date()) {
  if (!/^[0-9a-f]{32,80}$/.test(token)) return null;
  const hash = await sha256(token);
  const account = (await listAccounts(db)).find((a) => a.emailChange?.hash === hash);
  const change = account?.emailChange;
  // A new password since asking calls it off.
  if (!account || !change || account.off || change.version !== account.sessionVersion || Date.parse(change.expires) <= now.getTime()) return null;
  return { account, to: change.to };
}

export async function confirmEmailChange(db: any, token: string, now = new Date()): Promise<{ ok: true; to: string; first: string } | Fail> {
  const found = await openEmailChange(db, token, now);
  if (!found) return fail('This link has run out.');
  const { account, to } = found;
  if (await findByEmail(db, to)) return fail('Another account already uses that email.');
  // Google was connected for the old address; it can be connected again for the new one.
  await updateAccount(db, account.id, { email: to, google: false, emailChange: null, reset: null });
  if (account.memberId) await must(db.from('members').update({ email: to }).eq('id', account.memberId));
  if (account.submissionId) await must(db.from('member_submissions').update({ email: to }).eq('id', account.submissionId).eq('status', 'pending'));
  return { ok: true, to, first: account.first };
}
