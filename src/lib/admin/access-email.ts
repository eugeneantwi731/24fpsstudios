// The four access emails, on the same card as the account emails.

import { button, heading, layout, paragraph, type Sender } from './email';

const esc = (t: string) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const quote = (t: string) => `<p style="margin:16px 0 0;padding:2px 0 2px 16px;border-left:3px solid #E9295D;font-size:15px;line-height:1.6;font-weight:600;color:#3a3742">${esc(t)}</p>`;
const AUTO: Sender = { name: '24fps admin', roleLine: 'Sent automatically' };
const small = (t: string) => paragraph(t, 'font-size:13px;color:#6B6B73;margin-top:22px');
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const ALL: Record<string, (area: string) => string> = { publish: (a) => `publish anything in ${a}`, delete: (a) => `delete anything in ${a}`, decide: () => 'accept or decline applications', approve: () => 'approve or turn down profiles', openclose: () => 'open or close forms', export: () => 'export answers', restore: () => 'restore anything from Trash' };
const VERB: Record<string, string> = { publish: 'publish', delete: 'delete', decide: 'accept or decline', approve: 'approve or turn down profiles', openclose: 'open or close', export: 'export answers from', restore: 'restore' };

export const what = (r: { act: string; item: string; area: string; scope?: string }) =>
  r.scope === 'area' ? ALL[r.act](r.area) : `${VERB[r.act]} “${r.item}”${r.item !== r.area ? ` in ${r.area}` : ''}`;

const card = (subject: string, body: string, sender = AUTO) => ({ subject, html: layout(body, sender) });

export const askEmail = (who: string, r: { act: string; item: string; area: string; why?: string }, base: string) => card(
  `${who.split(' ')[0]} asked for access`,
  heading(`${esc(who.split(' ')[0])} asked for access`) + paragraph(`<b>${esc(who)}</b> wants to ${esc(what(r))}.`) + (r.why ? quote(r.why) : '') + button(`${base}/#people`, 'Answer the request') + small('You are getting this because you are an admin of the 24fps site.'),
);

export const answerEmail = (to: string, r: { act: string; item: string; area: string; state: string; scope?: string; note?: string; until?: number | null }, by: Sender, base: string) => {
  const yes = r.state === 'yes';
  const title = yes ? 'You have access' : 'Request turned down';
  return card(title, heading(title) + paragraph(`Hi ${esc(to.split(' ')[0])},`)
    + paragraph(yes ? `${esc(by.name)} gave you access to ${esc(what(r))}${r.scope === 'once' ? ', once' : ''}.` : `${esc(by.name)} turned down your request to ${esc(what(r))}.`)
    + (yes
      ? button(base, 'Open the admin') + small(r.scope === 'once' ? 'It works one time, then you would need to ask again.' : r.until ? `It lasts until ${day(r.until)}.` : 'It lasts until an admin takes it back.')
      : (r.note ? quote(r.note) : '') + small(`If you still need it, reply to ${esc(by.name.split(' ')[0])} or ask again in the admin.`)), by);
};

export const switchEmail = (to: string, on: string[], off: string[], by: Sender, base: string) => card(
  'What you can do changed',
  heading('What you can do changed') + paragraph(`Hi ${esc(to.split(' ')[0])},`) + paragraph(`${esc(by.name)} changed what you can do in the 24fps admin without asking.`)
    + (on.length ? paragraph(`<b>Now without asking:</b> ${on.map(esc).join(', ')}`) : '') + (off.length ? paragraph(`<b>Ask first again:</b> ${off.map(esc).join(', ')}`) : '') + button(base, 'Open the admin'),
  by,
);
