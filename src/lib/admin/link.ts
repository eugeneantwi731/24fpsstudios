// One account per person: a Crew member promoted to the admin keeps one password for both.
// The pairing is made only when an admin adds them, never matched again by email afterwards.

import { changeRow, readRow } from './access';

const crewRow = async (db: any, id: string) => (await db.from('admin_store').select('data, version').eq('key', `crew:${id}`).maybeSingle()).data;

async function setCrewHash(db: any, id: string, hash: string) {
  await changeRow(db, `crew:${id}`, (a: any) => ({ ...a, passwordHash: hash, reset: null, sessionVersion: (a.sessionVersion ?? 1) + 1 }));
}

/** Gives a new admin account the password of the Crew account with the same email. False when there is none to use. */
export async function linkCrew(db: any, adminId: string, email: string): Promise<boolean> {
  const { data, error } = await db.from('admin_store').select('key, data');
  if (error) throw new Error(error.message);
  const found = (data ?? []).find((r: any) => String(r.key).startsWith('crew:') && r.data?.email === email && r.data.passwordHash && !r.data.off)?.data;
  if (!found) return false;
  await db.from('admin_users').update({ password_hash: found.passwordHash, must_change_password: false }).eq('id', adminId);
  await changeRow(db, 'links', (rows: any) => [...(Array.isArray(rows) ? rows : []).filter((l: any) => l.admin !== adminId && l.crew !== found.id), { admin: adminId, crew: found.id }]);
  return true;
}

/**
 * Pairs the two accounts of someone signed in to both at once with the same email. Holding both
 * sessions proves both are theirs; an email typed into one of them alone never would.
 */
export async function pairSignedIn(db: any, adminId: string, adminEmail: string, crew: { id: string; email: string }): Promise<void> {
  const same = adminEmail?.trim().toLowerCase();
  if (!same || same !== crew.email?.trim().toLowerCase()) return;
  const rows = await readRow(db, 'links');
  if ((Array.isArray(rows) ? rows : []).some((l: any) => l.admin === adminId || l.crew === crew.id)) return;
  await changeRow(db, 'links', (now: any) => [...(Array.isArray(now) ? now : []), { admin: adminId, crew: crew.id }]);
}

/** Carries a new password across to the other account of the same person. */
export async function passwordChanged(db: any, from: 'admin' | 'crew', id: string, hash: string): Promise<void> {
  const rows = await readRow(db, 'links');
  const pair = (Array.isArray(rows) ? rows : []).find((l: any) => l[from] === id);
  if (!pair) return;
  if (from === 'crew') {
    const { error } = await db.from('admin_users').update({ password_hash: hash, must_change_password: false }).eq('id', pair.admin);
    if (error) throw new Error(error.message);
  } else if (await crewRow(db, pair.crew)) {
    await setCrewHash(db, pair.crew, hash);
  }
}
