import { saved, changeAnswers } from './content';
import { builtView, takesIt } from './builtin';
import { checkAnswers, linkOpens } from './forms';
import { passesBotCheck } from './turnstile';
import { getAdminSupabase } from '../supabase-admin';

/** What the page or its send needs to know about a built-in form. */
export async function built(env: any, kind: 'join' | 'member', token = '') {
  const view = builtView(await saved(env, 'forms'), kind);
  let rows: any[] = [];
  // Reading through changeAnswers without changing anything.
  if (view && token) await changeAnswers(getAdminSupabase(env), (all) => { rows = all; return null; });
  return { view, open: takesIt(view?.form, token, rows), link: !!view && linkOpens(view.form, token, rows) };
}

/**
 * Checks a send against the form: open, not a robot, added questions answered.
 * `locked` holds the page's own choices, which added questions can wait for.
 */
export async function checkBuilt(env: any, kind: 'join' | 'member', input: any, ip: string, locked: Record<string, string>) {
  const token = String(input.invite ?? '').slice(0, 64);
  const { view, open, link } = await built(env, kind, token);
  if (!open) return { error: String(view?.form.closedMsg || 'This form is closed.') };
  if (view && !(await passesBotCheck(env, view.form, String(input.robot ?? ''), ip))) return { error: 'We could not tell you apart from a robot. Please try again.' };
  const known = (view?.form.fields ?? []).filter((q: any) => q.lock && q.id in locked).map((q: any) => ({ ...q, req: false, other: true }));
  const extras = view?.extras ?? [];
  const values = { ...(input.extra && typeof input.extra === 'object' ? input.extra : {}), ...locked };
  const checked = checkAnswers({ id: view?.form.id, fields: [...known, ...extras] }, values);
  if (!checked.ok) {
    const [id, why] = Object.entries(checked.errors)[0];
    return { error: `${extras.find((q: any) => q.id === id)?.label ?? 'One of the questions'}: ${why}` };
  }
  const answers = Object.fromEntries(Object.entries(checked.answers).filter(([id]) => !(id in locked)));
  return { error: '', view, answers, token: link ? token : '' };
}

/** Keeps a row under the form: it marks a personal link used and holds added answers. */
export async function keepBuilt(env: any, formId: number, token: string, answers: Record<string, any>) {
  await changeAnswers(getAdminSupabase(env), (all) => [{ id: Date.now() * 1000 + Math.floor(Math.random() * 1000), form: formId, at: new Date().toISOString(), a: answers, read: false, ...(token ? { token } : {}) }, ...all]);
}
