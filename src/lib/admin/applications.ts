// Join applications: who is waiting, moving them along, notes and email.

import { record, registerUndo } from './history';
import { paragraphs, sendEmail, signature } from './email';
import { changeRow, readRow } from './access';

/** Stored status → what the admin calls it. */
export const STATES = { pending: 'New', reviewing: 'Reviewing', approved: 'Accepted', rejected: 'Not this time' } as const;
export type State = keyof typeof STATES;

type Result = { ok: true } | { ok: false; error: string };
interface Actor { id: string }

const gone: Result = { ok: false, error: 'That application is no longer there.' };

async function must(query: any) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function load(db: any, actor: Actor, id: string) {
  const [application, who] = await Promise.all([
    must(db.from('join_submissions').select('*').eq('id', id).maybeSingle()),
    must(db.from('admin_users').select('name, username, role_line').eq('id', actor.id).maybeSingle()),
  ]);
  return { application, name: who?.name || who?.username || 'Someone', roleLine: who?.role_line || '24fps' };
}

const entry = (actor: Actor, id: string, summary: string) =>
  ({ userId: actor.id, section: 'Applications', itemType: 'application', itemId: id, summary });

export async function setState(db: any, actor: Actor, id: string, state: string): Promise<Result> {
  if (!Object.hasOwn(STATES, state)) return { ok: false, error: 'Unknown state.' };
  const { application, name } = await load(db, actor, id);
  if (!application) return gone;
  const before = application.status;
  if (before === state) return { ok: true };
  await must(db.from('join_submissions').update({ status: state, reviewed_by: name, reviewed_at: new Date().toISOString() }).eq('id', id));
  await record(db, {
    ...entry(actor, id, `moved ${application.full_name} to ${STATES[state as State]}`),
    changes: [{ field: 'status', before, after: state }],
  });
  return { ok: true };
}

registerUndo('application', async (db, id, changes) => {
  const status = changes.find((c) => c.field === 'status')?.before;
  if (status) await must(db.from('join_submissions').update({ status }).eq('id', id));
});

export async function addNote(db: any, actor: Actor, id: string, text: string): Promise<Result> {
  const note = text.trim();
  if (!note) return { ok: false, error: 'Write the note first.' };
  const { application, name } = await load(db, actor, id);
  if (!application) return gone;
  const notes = [...(application.notes ?? []), { by: name, text: note, at: new Date().toISOString() }];
  await must(db.from('join_submissions').update({ notes }).eq('id', id));
  await record(db, { ...entry(actor, id, `added a note on ${application.full_name}`), changes: [], noUndoReason: 'Notes stay on the application.' });
  return { ok: true };
}

export async function emailApplicant(db: any, env: { BREVO_API_KEY?: string }, actor: Actor, id: string, subject: string, body: string): Promise<Result> {
  if (!subject.trim() || !body.trim()) return { ok: false, error: 'Add a subject and a message.' };
  const { application, name, roleLine } = await load(db, actor, id);
  if (!application) return gone;
  const html = paragraphs(body) + signature({ name, roleLine });
  const sent = await sendEmail(env, { to: application.email, subject: subject.trim(), html });
  await must(db.from('join_submission_emails').insert({
    submission_id: id, sent_by: name, to_email: application.email, subject: subject.trim(), body: body.trim(),
    status: sent.ok ? 'sent' : 'failed', error_message: sent.ok ? null : sent.error,
  }));
  if (!sent.ok) return sent;
  await record(db, { ...entry(actor, id, `emailed ${application.full_name} "${subject.trim()}"`), changes: [], noUndoReason: 'A sent email cannot be taken back.' });
  return { ok: true };
}

// A deleted application waits in the store for 30 days, with the emails sent about it.
const KEPT = 30 * 86_400_000;
const young = (rows: any[]) => (rows ?? []).filter((r) => Date.now() - Date.parse(r.at) < KEPT + 86_400_000);

export async function deleteApplication(db: any, actor: Actor, id: string): Promise<Result> {
  const { application } = await load(db, actor, id);
  if (!application) return gone;
  const emails = await must(db.from('join_submission_emails').select('*').eq('submission_id', id));
  await changeRow(db, 'removed-applications', (rows) => [{ at: new Date().toISOString(), application, emails: emails ?? [] }, ...young(rows).filter((r: any) => r.application.id !== id)]);
  await must(db.from('join_submissions').delete().eq('id', id));
  await record(db, { ...entry(actor, id, `deleted ${application.full_name}'s application`), changes: [], noUndoReason: 'Restore it from Trash within 30 days.' });
  return { ok: true };
}

export async function restoreApplication(db: any, actor: Actor, id: string): Promise<Result> {
  const row = young(await readRow(db, 'removed-applications')).find((r: any) => r.application.id === id);
  if (!row) return gone;
  await must(db.from('join_submissions').insert(row.application));
  if (row.emails.length) await must(db.from('join_submission_emails').insert(row.emails));
  await changeRow(db, 'removed-applications', (rows) => young(rows).filter((r: any) => r.application.id !== id));
  await record(db, { ...entry(actor, id, `restored ${row.application.full_name}'s application`), changes: [], noUndoReason: 'Delete it again from Applications.' });
  return { ok: true };
}

export async function purgeApplication(db: any, id: string): Promise<Result> {
  await changeRow(db, 'removed-applications', (rows) => young(rows).filter((r: any) => r.application.id !== id));
  return { ok: true };
}

/** A safe link for what an applicant typed, or null if it is not a web address. */
export function portfolioUrl(value: string): string | null {
  const v = (value ?? '').trim();
  if (/^https?:\/\//i.test(v)) return v;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v) ? `https://${v}` : null;
}

export function ago(at: string, now = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(at).getTime()) / 60_000));
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  const days = Math.floor(minutes / 1440);
  if (days < 7) return say(days, 'day');
  return days < 60 ? say(Math.floor(days / 7), 'week') : say(Math.floor(days / 30), 'month');
}
