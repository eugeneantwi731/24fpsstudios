import type { APIRoute } from 'astro';
import { requireRole, jsonOk, jsonError } from '../../../lib/admin-auth';
import { ACTS, applyOp, changeRow, wantsMail, withDefaults } from '../../../lib/admin/access';
import { answerEmail, askEmail, switchEmail } from '../../../lib/admin/access-email';
import { sendEmail } from '../../../lib/admin/email';
import { isAdmin } from '../../../lib/admin/permissions';

export const prerender = false;

const NAMES: Record<string, string> = { publish: 'Publish', delete: 'Delete', decide: 'Accept or decline applications', approve: 'Approve member profiles', openclose: 'Open or close forms', export: 'Export answers', restore: 'Restore from Trash' };

/** Asking for access, answering, the editor switches, and what each person has seen. */
export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const auth = await requireRole({ cookies, locals }, ['admin', 'editor']);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const text = await request.text();
  if (text.length > 250_000) return jsonError(413, 'That is too much to save.');
  let op: any;
  try { op = JSON.parse(text); } catch { return jsonError(400, 'That did not save.'); }
  const { supabase: db, admin } = auth;

  // Which notifications this person has opened is theirs alone.
  if (op.op === 'ntf') {
    await changeRow(db, `ntf-${admin.id}`, () => ({ seen: op.data?.seen ?? {}, log: Array.isArray(op.data?.log) ? op.data.log.slice(0, 200) : [] }));
    return jsonOk();
  }

  const { data: accounts, error } = await db.from('admin_users').select('id, name, username, email, role, role_line');
  if (error) throw new Error(error.message);
  const people = accounts.map((p: any) => ({ ...p, name: p.name || p.username }));
  let before: any, after: any;
  try {
    after = await changeRow(db, 'access', (data) => { before = withDefaults(data); return applyOp(before, admin, op, people); });
  } catch (e) {
    return jsonError(400, (e as Error).message);
  }

  const env = (locals as any).runtime?.env;
  const base = env?.ADMIN_BASE_URL || 'https://admin.24fpsstudios.com';
  const me = people.find((p: any) => p.id === admin.id);
  const sender = { name: admin.name, roleLine: me?.role_line || 'Admin' };
  const mails: { to: string; subject: string; html: string }[] = [];
  const wanting = (p: any) => p.email && wantsMail(after, p, 'access');
  if (op.op === 'ask') {
    const asked = after.reqs.find((r: any) => !before.reqs.some((x: any) => x.id === r.id));
    if (asked) people.filter((p: any) => isAdmin(p.role) && wanting(p)).forEach((p: any) => mails.push({ to: p.email, ...askEmail(admin.name, asked, base) }));
  } else if (op.op === 'decide') {
    const r = after.reqs.find((x: any) => x.id === op.id);
    const to = people.find((p: any) => p.id === r?.uid);
    if (to && wanting(to)) mails.push({ to: to.email, ...answerEmail(to.name, { ...r, until: after.grants.find((g: any) => g.key === r.key && g.uid === r.uid && g.act === r.act)?.until }, sender, base) });
  } else if (op.op === 'perm') {
    for (const p of people.filter((x: any) => x.role === 'editor' && wanting(x))) {
      const on = ACTS.filter((a) => after.perm[p.id]?.[a] && !before.perm[p.id]?.[a]).map((a) => NAMES[a]);
      const off = ACTS.filter((a) => before.perm[p.id]?.[a] && !after.perm[p.id]?.[a]).map((a) => NAMES[a]);
      if (on.length || off.length) mails.push({ to: p.email, ...switchEmail(p.name, on, off, sender, base) });
    }
  }
  const work = Promise.all(mails.map((m) => sendEmail(env, m).then((r) => { if (!r.ok) console.error('[access]', r.error); })));
  const ctx = (locals as any).runtime?.ctx;
  if (ctx?.waitUntil) ctx.waitUntil(work); else await work;
  return jsonOk();
};
