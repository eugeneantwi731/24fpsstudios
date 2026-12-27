// A member's own Team page profile. Nothing they send goes live until it is approved.

import { readProfile, upload, type ProfileInput } from '../admin/team';
import { setGrad } from '../admin/grad';
import { getAccount, updateAccount, type Account } from './accounts';

async function must(query: any) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

/** The profile on the Team page (by link or approval) and the one still waiting. */
export async function myProfile(db: any, account: Account) {
  const waiting = account.submissionId ? await must(db.from('member_submissions').select('*').eq('id', account.submissionId).maybeSingle()) : null;
  let member = account.memberId ? await must(db.from('members').select('*').eq('id', account.memberId).maybeSingle()) : null;
  if (!member && waiting?.status === 'approved') member = await must(db.from('members').select('*').eq('submission_id', waiting.id).maybeSingle());
  // Someone who was on the Team page before they had an account.
  if (!member) member = (await must(db.from('members').select('*').eq('email', account.email)))?.find((m: any) => !m.deleted_at) ?? null;
  if (member && member.id !== account.memberId) await updateAccount(db, account.id, { memberId: member.id });
  return { member, waiting: waiting?.status === 'pending' ? waiting : null };
}

export async function sendProfile(db: any, id: string, input: ProfileInput, grad: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const account = await getAccount(db, id);
  if (!account) return { ok: false, error: 'Sign in again.' };
  const { member, waiting } = await myProfile(db, account);
  // Their status is the team's to decide, not theirs.
  const { profile, errors } = readProfile({ ...input, category: member?.category ?? account.cat });
  if (errors.length) return { ok: false, error: errors[0] };
  const photo = await upload(db, input.photo);
  if (photo.error) return { ok: false, error: photo.error };
  const row = {
    ...profile,
    photo_url: photo.url ?? (input.removePhoto ? null : waiting?.photo_url ?? member?.photo_url ?? null),
    status: 'pending',
  };
  let submissionId = waiting?.id as string | undefined;
  if (submissionId) await must(db.from('member_submissions').update(row).eq('id', submissionId));
  else submissionId = (await must(db.from('member_submissions').insert(row).select('id').single())).id;
  await updateAccount(db, account.id, { submissionId, ...(member ? { memberId: member.id } : {}) });
  // Faculty have no graduation.
  await setGrad(db, submissionId!, input.category === 'faculty' ? '' : grad);
  return { ok: true };
}

export async function takeBack(db: any, id: string): Promise<void> {
  const account = await getAccount(db, id);
  if (!account?.submissionId || !account.memberId) return;
  await must(db.from('member_submissions').delete().eq('id', account.submissionId).eq('status', 'pending'));
  await updateAccount(db, id, { submissionId: null });
}

/** The profile a waiting change belongs to, so approving updates it and never makes a second one. */
export async function profileOwner(db: any, listAccounts: (db: any) => Promise<Account[]>, submissionId: string): Promise<string | undefined> {
  return (await listAccounts(db)).find((a) => a.submissionId === submissionId)?.memberId ?? undefined;
}
