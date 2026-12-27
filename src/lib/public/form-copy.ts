// The member form's "here is what you sent" email.

import { changeRow } from '../admin/access';

const DAY = 86_400_000;

/**
 * True the one time this copy may go. The address is typed by whoever fills in the form,
 * so it gets at most one a day and nobody can use the form to flood someone.
 */
export async function claimCopy(db: any, row: { id: string; email: string }, now = new Date()): Promise<boolean> {
  const to = row.email.trim().toLowerCase();
  let mine = false;
  await changeRow(db, 'formcopy', (data) => {
    const next: Record<string, { at: string; id: string }> = { ...data };
    const last = next[to];
    mine = !last || (last.id !== row.id && now.getTime() - Date.parse(last.at) >= DAY);
    if (mine) next[to] = { at: now.toISOString(), id: row.id };
    return next;
  });
  return mine;
}

const KIND: Record<string, string> = { student: 'Student', alumni: 'Alumni', faculty: 'Faculty' };

/** A stored submission as the email shows it. */
export const answers = (row: any, grad: string) => ({
  name: row.name, nickname: row.nickname ?? '', status: KIND[row.category] ?? row.category, program: row.program ?? '', grad: row.category === 'faculty' ? '' : grad,
  role: row.role, skills: (row.expertise ?? []).join(', '), email: row.email, portfolio: row.portfolio ?? '',
  socials: Object.values(row.socials ?? {}).join('\n'), bio: row.bio ?? '',
});
