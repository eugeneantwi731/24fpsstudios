import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { gate, readRow, withDefaults } from '../../../lib/admin/access';
import { changeRow } from '../../../lib/admin/access';
import { invite, listAccounts } from '../../../lib/crew/accounts';
import { later } from '../../../lib/crew/later';
import { mail } from '../../../lib/crew/mail';
import { leadGone } from '../../../lib/crew/events';
import { num } from '../../../lib/crew/classroom';
import { answerDelete, share, turnAccess, uninvite, type Person } from '../../../lib/crew/staff';

export const prerender = false;

const CREW = 'https://crew.24fpsstudios.com';

const coordinator = async (db: any, id: string) => withDefaults(await readRow(db, 'access')).coord.includes(id);

export const POST: APIRoute = async ({ request, cookies, locals, url }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const form = await request.formData();
  const field = (n: string) => String(form.get(n) ?? '');
  const { supabase: db, admin } = auth;
  const uid = field('uid');

  // The month the academic year turns over, for both apps. Admins only.
  if (field('op') === 'year') {
    const month = Number(field('month'));
    if (admin.role === 'editor' || !Number.isInteger(month) || month < 0 || month > 11) return jsonError(403, 'Only an admin can change this.');
    await changeRow(db, 'year', () => ({ month }));
    return jsonOk();
  }
  // Someone with no profile yet, invited from Team.
  if (field('op') === 'add') {
    const refusedAdd = await gate(db, admin, [{ act: 'decide', area: 'Team', item: field('first') }]);
    if (refusedAdd) return jsonError(403, refusedAdd);
    if (!/^[0-9a-f-]{36}$/.test(uid)) return jsonError(400, 'Unknown action.');
    const made = await invite(db, { id: uid, email: field('email'), first: field('first'), last: field('last'), cat: ['alumni', 'faculty'].includes(field('cat')) ? field('cat') : 'student' }, new Date(), { secret: field('secret') });
    return made.ok ? jsonOk() : jsonError(400, made.error);
  }

  // Who it is comes from the database, never from the screen.
  const { data: member } = await db.from('members').select('*').eq('id', uid).maybeSingle();
  const { data: applicant } = member ? { data: null } : await db.from('join_submissions').select('*').eq('id', uid).maybeSingle();
  const waiting = member || applicant ? null : (await listAccounts(db)).find((a) => a.id === uid && !a.joinedAt && !a.memberId);
  if (!member && !applicant && !waiting) return jsonError(404, 'That person is no longer there.');
  const words = String(member?.name ?? applicant?.full_name ?? `${waiting!.first} ${waiting!.last}`).trim().split(/\s+/);
  const person: Person = waiting ? { email: waiting.email, first: waiting.first, last: waiting.last, cat: waiting.cat } : {
    email: member?.email ?? applicant!.email, first: words[0] ?? '', last: words.length > 1 ? words.at(-1)! : '',
    cat: member?.category ?? (applicant!.status_type === 'alumni' ? 'alumni' : 'student'),
    program: (member ? member.program : applicant!.student_program || applicant!.program) ?? '', memberId: member?.id ?? null,
  };
  const refused = await gate(db, admin, [{ act: 'decide', area: member ? 'Team' : 'Applications', item: words.join(' ') }]);
  if (refused) return jsonError(403, refused);

  const op = field('op');
  if (op === 'uninvite') {
    const res = await uninvite(db, uid);
    return res.ok ? jsonOk() : jsonError(400, res.error);
  }
  if (op === 'invite' || op === 'reset') {
    const local = !url.hostname.endsWith('24fpsstudios.com');
    const link = `${local ? `${url.origin}/crew` : CREW}${op === 'invite' ? '/welcome?invite=' : '/reset?token='}${field('secret')}`;
    const res = await share(db, (locals as any).runtime?.env, op, person, { secret: field('secret'), via: field('via'), link, subject: field('subject'), text: field('text') });
    return res.ok ? jsonOk() : jsonError(400, res.error);
  }
  if (op === 'off' || op === 'on') {
    const res = await turnAccess(db, await listAccounts(db), { uid, email: person.email }, op === 'on');
    if (!res.ok) return jsonError(400, res.error);
    const env = (locals as any).runtime?.env;
    await later(locals, mail(env, op === 'on' ? 'access-on' : 'access-off', { email: person.email, first: person.first }));
    if (op === 'off') await later(locals, leadGone(env, db, `m${num(uid)}`, words.join(' ')));
    return jsonOk();
  }
  if (op === 'delete-go' || op === 'delete-no') {
    // Deleting a person's work is for admins and Coordinators, never an ordinary editor.
    if (admin.role === 'editor' && !(await coordinator(db, admin.id))) return jsonError(403, 'Only an admin or Coordinator can do that.');
    const res = await answerDelete(db, await listAccounts(db), { uid, email: person.email }, op === 'delete-go');
    return res.ok ? jsonOk() : jsonError(400, res.error);
  }
  return jsonError(400, 'Unknown action.');
};
