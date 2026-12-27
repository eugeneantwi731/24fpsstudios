import type { APIRoute } from 'astro';
import { getAdminSupabase } from '../../../../lib/supabase-admin';
import { changeAnswers, saved } from '../../../../lib/public/content';
import { checkAnswers, copyEmail, formLive, GATE_SAYS, linkOpens, memberGate } from '../../../../lib/public/forms';
import { formMember } from '../../../../lib/public/member';
import { passesBotCheck } from '../../../../lib/public/turnstile';
import { notifySoon } from '../../../../lib/admin/notify';
import { NO_REPLY_FROM, paragraphs, sendEmail } from '../../../../lib/admin/email';

export const prerender = false;

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const flat = (v: any) => (Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v && typeof v === 'object' ? [v.first, v.other, v.last].filter(Boolean).join(' ') : String(v ?? ''));

export const POST: APIRoute = async ({ params, request, locals, cookies }) => {
  const env = (locals as any).runtime?.env;
  const raw = await request.text();
  if (raw.length > 100_000) return reply(413, { error: 'That is too long to send.' });
  let input: any;
  try { input = JSON.parse(raw); } catch { return reply(400, { error: 'That did not send.' }); }
  // A field people cannot see: only a robot fills it in.
  if (input.website) return reply(200, { ok: true });

  const form = ((await saved(env, 'forms')) ?? []).find((f) => !f.built && f.slug === params.slug);
  if (!form) return reply(404, { error: 'This form does not exist.' });
  // Twenty answers an hour from one place: a room sharing one connection can still sign up.
  const kv = env?.SESSIONS;
  const key = `form:${form.id}:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const count = Number((await kv?.get(key)) ?? 0);
  if (count >= 20) return reply(429, { error: 'That is a lot of answers. Please try again later.' });

  if (!(await passesBotCheck(env, form, String(input.robot ?? ''), request.headers.get('cf-connecting-ip') ?? ''))) return reply(403, { error: 'We could not tell you apart from a robot. Please try again.' });

  const checked = checkAnswers(form, input.values);
  if (!checked.ok) return reply(400, { error: 'Please check the marked questions.', errors: checked.errors });

  const token = String(input.token ?? '');
  const member = form.who === 'members' ? await formMember(env, cookies) : null;
  let refused: keyof typeof GATE_SAYS | null = null;
  const done = await changeAnswers(getAdminSupabase(env), (rows) => {
    const linked = linkOpens(form, token, rows);
    const answered = rows.filter((r) => r.form === form.id).length;
    if (!linked && !formLive(form, answered)) return null;
    refused = memberGate(form, member, rows, linked);
    if (refused) return null;
    const id = rows.reduce((max, r) => Math.max(max, r.id ?? 0), 0) + 1;
    return [{ id, form: form.id, at: new Date().toISOString(), read: false, a: checked.answers, ...(linked ? { token } : {}), ...(member ? { member: member.id } : {}) }, ...rows].slice(0, 2000);
  });
  if (!done) return reply(403, { error: refused ? GATE_SAYS[refused as keyof typeof GATE_SAYS] : form.closedMsg || 'This form is closed.' });
  await kv?.put(key, String(count + 1), { expirationTtl: 3600 });

  // The team hears the same way as for applications and messages.
  await notifySoon(locals);
  // The answer is saved: email trouble is only logged.
  const lines = form.fields.filter((q: any) => q.id in checked.answers).map((q: any) => `${q.label}: ${flat(checked.answers[q.id])}`).join('\n');
  const mail = (to: string, subject: string, html: string, from?: string) => sendEmail(env, { to, subject, html, from })
    .then((r: any) => { if (!r.ok) console.error('[forms]', r.error); })
    .catch((e) => console.error('[forms]', e));
  const jobs = String(form.notify ?? '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 5)
    .map((to) => mail(to, `New answer: ${form.title}`, paragraphs(lines)));
  const theirs = form.fields.find((q: any) => q.type === 'email' && checked.answers[q.id]);
  if (form.copy && theirs) jobs.push(mail(checked.answers[theirs.id], `Your answers to ${form.title}`, copyEmail(form, checked.answers), NO_REPLY_FROM));
  const all = Promise.all(jobs);
  const wait = (locals as any).runtime?.ctx?.waitUntil;
  if (wait) (locals as any).runtime.ctx.waitUntil(all);
  else await all;
  return reply(200, { ok: true });
};
