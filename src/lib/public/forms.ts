// The rules for forms made in the admin: when they take answers, what counts as a
// proper answer, personal links, and how long answers are kept.

import { ANSWER_URL, isAnswerKey } from './files';
import type { Site } from './site';

export const PERSONAL_DAYS = 14;
const DAY = 86_400_000;
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function formLive(form: any, answers: number, now = new Date()): boolean {
  if (form?.status !== 'open') return false;
  // Ghana keeps UTC all year: the closing day runs to midnight UTC.
  if (form.closeOn && now.toISOString().slice(0, 10) > form.closeOn) return false;
  return !(Number(form.limit) > 0 && answers >= Number(form.limit));
}

/** Why this person may not answer a members-only form. A personal link stands in for signing in. */
export function memberGate(form: any, member: { id: string; alumni: boolean } | null, answers: any[], linked: boolean): 'signin' | 'alumni' | 'done' | null {
  if (form?.who !== 'members' || linked) return null;
  if (!member) return 'signin';
  if (member.alumni && form.mAlumni === false) return 'alumni';
  return form.mOnce && answers.some((r) => r.form === form.id && r.member === member.id) ? 'done' : null;
}

export const GATE_SAYS = {
  signin: 'This form is for 24fps Crew members. Sign in to answer it.',
  alumni: 'This form is for current members, not alumni.',
  done: 'You have already answered this form. Thank you.',
};

/** A personal link works once, for 14 days, even when the form is closed. */
export function linkOpens(form: any, token: string, answers: any[], now = new Date()): boolean {
  const link = list(form?.sent).find((x) => x.token === token);
  if (!token || !link || link.cancelled || link.used) return false;
  if (answers.some((r) => r.form === form.id && r.token === token)) return false;
  return now.getTime() <= Date.parse(`${link.sent}T12:00:00Z`) + PERSONAL_DAYS * DAY;
}

const has = (source: any, value: any, wanted: string) => {
  if (value == null || value === '') return false;
  const all = list(Array.isArray(value) ? value : [value]);
  return all.includes(wanted) || (wanted === 'Other' && !!source.other && all.some((x) => x && !list(source.opts).includes(x)));
};

function shown(fields: any[], q: any, values: any, seen = new Set<string>()): boolean {
  // A section waiting for an answer takes all its questions with it.
  if (q.type !== 'heading') {
    let head: any = null;
    for (const x of fields) { if (x.type === 'heading') head = x; if (x === q) break; }
    if (head?.when && !shown(fields, head, values, seen)) return false;
  }
  if (!q.when) return true;
  const source = fields.find((x) => x.id === q.when.q);
  if (!source || seen.has(q.id)) return true;
  seen.add(q.id);
  return has(source, values[source.id], q.when.is) && shown(fields, source, values, seen);
}

function scale(q: any): string[] {
  const [from, to] = String(q.range || '1-5').split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
}

/** What is wrong on one page of a paged form. A file is checked for real when it is sent. */
export function pageErrors(form: any, values: any, ids: string[]): Record<string, string> {
  const out = checkAnswers(form, values);
  if (out.ok) return {};
  const typeOf = (id: string) => list(form.fields).find((q) => q.id === id)?.type;
  return Object.fromEntries(Object.entries(out.errors).filter(([id]) => ids.includes(id) && !(typeOf(id) === 'file' && values[id])));
}

const escape = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const flat = (q: any, v: any): string => (q.type === 'scale' ? `${v} out of ${scale(q).at(-1)}` : Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v && typeof v === 'object' ? [v.first, v.other, v.last].filter(Boolean).join(' ') : String(v ?? ''));

/** The email someone gets with their own answers, grouped as the form was. */
export function copyEmail(form: any, answers: Record<string, any>): string {
  const cell = 'padding:9px 0;border-top:1px solid #EFEAEC;text-align:left;vertical-align:top;font-size:13.5px';
  let head: any = null, rows = '';
  for (const q of list(form.fields)) {
    if (q.type === 'heading') { head = q; continue; }
    if (!(q.id in answers) || q.type === 'agree' || !shown(form.fields, q, answers)) continue;
    if (head) rows += `<tr><td colspan="2" style="padding:16px 0 6px;font-size:11px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:#E9295D">${escape(head.label)}</td></tr>`;
    head = null;
    rows += `<tr><th style="${cell};width:44%;padding-right:14px;font-weight:800;color:#1A1A1A">${escape(q.label)}</th><td style="${cell};color:#4a4752;word-break:break-word">${escape(flat(q, answers[q.id]))}</td></tr>`;
  }
  const first = list(form.fields).find((q) => q.type === 'name');
  const name = first ? answers[first.id]?.first : '';
  return `<div style="max-width:560px;font-family:Raleway,Arial,Helvetica,sans-serif;color:#1A1A1A;padding:22px 22px 18px">
  <img src="https://24fpsstudios.com/images/email/24fps-mark.png" width="64" height="64" alt="24fps" style="display:block;margin-bottom:14px">
  <h4 style="margin:0 0 6px;font-size:20px;font-weight:900">${escape(form.thanksTitle || 'Sent')}${name ? `, ${escape(name)}` : ''}</h4>
  <p style="margin:0;font-size:14px;line-height:1.55;color:#4a4752">${escape(form.thanks)}</p>
  <p style="margin:18px 0 6px;font-size:10.5px;font-weight:900;letter-spacing:.12em;color:#a19dab">WHAT YOU SENT</p>
  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}</table>
  <p style="margin:16px 0 0;font-size:12px;color:#a19dab">You are getting this because you filled in a form on 24fpsstudios.com. Reply to this email if anything looks wrong.</p></div>`;
}

/** The answer in the shape its question expects, or nothing. */
function take(q: any, value: any): any {
  if (q.type === 'name') {
    const name = { first: text(value?.first, 80), other: text(value?.other, 80), last: text(value?.last, 80) };
    return name.first || name.other || name.last ? name : undefined;
  }
  if (q.type === 'agree') return value === true || value === 'yes' ? true : undefined;
  if (q.type === 'check' || q.type === 'tags') {
    const picked = list(value).map((x) => text(x, 200)).filter(Boolean).slice(0, 50);
    return picked.length ? picked : undefined;
  }
  return text(value, q.type === 'long' ? 8000 : 500) || undefined;
}

export function checkAnswers(form: any, values: any): { ok: true; answers: Record<string, any> } | { ok: false; errors: Record<string, string> } {
  const fields = list(form?.fields);
  const answers: Record<string, any> = {};
  const errors: Record<string, string> = {};
  for (const q of fields) {
    if (q.type === 'heading' || !shown(fields, q, values ?? {})) continue;
    const value = take(q, values?.[q.id]);
    let error = '';
    if (q.type === 'agree' && !value) error = 'Tick this to go on.';
    else if (q.type === 'name' && q.req && !(value?.first && value?.last)) error = 'Add your first and last name.';
    else if (value === undefined) error = q.req ? (q.type === 'tags' ? 'Add at least one.' : 'This one is required.') : '';
    else if (q.type === 'file' && !(value.startsWith(ANSWER_URL) && isAnswerKey(value.slice(ANSWER_URL.length), form.id))) error = 'Upload the file again.';
    else if (q.type === 'number' && Number.isNaN(Number(value))) error = 'Enter a number.';
    else if (q.type === 'number' && q.min != null && Number(value) < q.min) error = `Enter ${q.min} or more.`;
    else if (q.type === 'number' && q.max != null && Number(value) > q.max) error = `Enter ${q.max} or less.`;
    else if (q.type === 'scale' && !scale(q).includes(value)) error = 'Pick from the scale.';
    else if (q.type === 'email' && !MAIL.test(value)) error = 'Enter a valid email.';
    else if (q.type === 'link' && !/^(https?:\/\/)?[^\s.]+\.[^\s]+$/.test(value)) error = 'Enter a valid link.';
    else if (q.type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(value)) error = 'Pick a date.';
    else if (q.type === 'long' && q.words && value.split(/\s+/).length > q.words) error = `Keep it to ${q.words} words.`;
    else if (['dropdown', 'choice', 'check'].includes(q.type) && !q.other && list(q.opts).length && list(Array.isArray(value) ? value : [value]).some((x) => !q.opts.includes(x))) error = 'Pick from the list.';
    else if (q.type === 'yesno' && !['Yes', 'No'].includes(value)) error = 'Pick Yes or No.';
    if (error) errors[q.id] = error;
    else if (value !== undefined) answers[q.id] = value;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, answers };
}

/** Drops answers whose time is up: so many months after their form closed. */
export function stillKept(rows: any[], forms: any[], now = new Date()): any[] {
  return rows.filter((row) => {
    const form = forms.find((f) => f.id === row.form);
    const months = Number(form?.keep || 12);
    if (!form || form.built || !form.closeOn || !months) return true;
    const gone = new Date(`${form.closeOn}T00:00:00Z`);
    gone.setUTCMonth(gone.getUTCMonth() + months);
    return now < gone;
  });
}

/** Applies what an editor changed, leaving answers that arrived in the meantime alone. */
export function mergeAnswers(stored: any[], change: { put: any[]; remove: number[] }): any[] {
  const put = new Map(change.put.map((r) => [r.id, r]));
  const kept = stored.filter((r) => !change.remove.includes(r.id)).map((r) => {
    const next = put.get(r.id);
    put.delete(r.id);
    return next ?? r;
  });
  return [...put.values(), ...kept];
}

export function answerState(row: any, now = new Date()) {
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(row.at)) / DAY));
  const when = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 14 ? `${days} days ago` : `${Math.floor(days / 7)} weeks ago`;
  return { ...row, when, date: new Date(row.at).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) };
}

/** The Join form's switch in Forms is what opens and closes applications. */
export function withJoin(s: Site, forms: any[] | null): Site {
  const join = list(forms).find((f) => f.built === 'join');
  if (!join) return s;
  return { ...s, open: join.status === 'open', close: /^\d{4}-\d\d-\d\d$/.test(join.closeOn) ? join.closeOn : '', closed: String(join.closedMsg || s.closed) };
}
