// The Join and member pages have their own design. Their form in the admin gives
// them their wording, whether they are open, and any questions added to them.

import { formLive, linkOpens } from './forms';

export function builtView(forms: any[] | null, kind: 'join' | 'member') {
  const form = forms?.find((f) => f.built === kind);
  if (!form) return null;
  const words: Record<string, { label: string; help: string; ph: string }> = {};
  const extras: any[] = [];
  let heading: any = null;
  const more = { id: 'more', type: 'heading', label: 'A few more questions', help: '' };
  for (const q of form.fields ?? []) {
    if (q.type === 'heading') heading = q;
    // Forms saved before Join asked for a graduation year still carry the old wording.
    if (q.lock && q.id === 'year' && q.label === 'Year / Level') words.year = { label: 'Graduation Year', help: String(q.help ?? ''), ph: 'e.g. 2027' };
    else if (q.lock) words[q.id] = { label: String(q.label ?? ''), help: String(q.help ?? ''), ph: String(q.ph ?? '') };
    else if (q.type !== 'heading') {
      // A section added in the admin comes with its questions; one of the page's own
      // sections is already on the page, so those questions share one title.
      const title = heading && !heading.lock ? heading : more;
      if (!extras.includes(title)) extras.push(title);
      extras.push(q);
    }
  }
  return { form, words, extras };
}

/** Open to everyone, or to this one person holding a personal link. */
export const takesIt = (form: any, token: string, rows: any[], now = new Date()) =>
  !form || formLive(form, 0, now) || linkOpens(form, token, rows, now);

const say = (v: any) => (v === true ? 'Yes' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? [v.first, v.other, v.last].filter(Boolean).join(' ') : String(v));

export function withExtras(text: string, fields: any[], answers: Record<string, any>) {
  const lines = fields.filter((q) => answers[q.id] !== undefined).map((q) => `${q.label}: ${say(answers[q.id])}`);
  return lines.length ? `${text}\n\n${lines.join('\n')}` : text;
}
