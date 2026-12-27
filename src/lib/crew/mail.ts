// The emails from the design: the same words, in the same card, from the same address.
// Account and safety emails are always sent; the rest follow the switches in Settings.

import { ACCOUNTS_FROM, NO_REPLY_FROM, sendEmail } from '../admin/email';
import { wants } from './settings';
import type { Account } from './accounts';

export const CREW = 'https://crew.24fpsstudios.com';
export const esc = (t: unknown) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const LOGO = 'https://24fpsstudios.com/images/email/24fps-email-logo.png';
const P = 'margin:14px 0 0;font-size:15px;line-height:1.6;font-weight:500;color:#1A1A1A;';

const h1 = (t: string) => `<h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:900;letter-spacing:-.4px;color:#1A1A1A">${t}</h1>`;
const p = (t: string, extra = '') => `<p style="${P}${extra}">${t}</p>`;
const small = (t: string) => p(t, 'font-size:13px;color:#6B6B73;margin-top:22px');
const facts = (rows: [string, string][]) => `<table cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0">${rows.filter(([, v]) => v).map(([k, v]) =>
  `<tr><td style="padding:6px 16px 6px 0;font-size:11px;line-height:20px;font-weight:900;letter-spacing:.12em;color:#8B8794;white-space:nowrap;vertical-align:baseline">${k}</td><td style="padding:6px 0;font-size:14.5px;line-height:20px;font-weight:700;color:#1A1A1A;vertical-align:baseline">${v}</td></tr>`).join('')}</table>`;
const box = (t: string) => t ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0"><tr><td style="padding:16px 18px;border-radius:14px;background:#F6F4F8;font-size:14.5px;line-height:1.55;font-weight:600;color:#1A1A1A">${t}</td></tr></table>` : '';
const quote = (t: string) => box(`&ldquo;${esc(t)}&rdquo;`);
const INFO = '<a href="mailto:info@24fpsstudios.com" style="color:#E9295D;font-weight:700">info@24fpsstudios.com</a>';

/** The switch each kind of email follows. Kinds not listed cannot be turned off. */
const SWITCH: Record<string, [string, string]> = {
  challenge: ['challenges', 'New challenges'], due: ['deadlines', 'Deadline reminders'],
  feedback: ['feedback', 'Feedback on my work'], again: ['feedback', 'Feedback on my work'],
  announcement: ['announcements', 'Announcements'], 'ann-comment': ['anncomments', 'Comments on announcements'],
  chat: ['chat', 'Missed chat messages'], 'work-in': ['work', 'Work sent in'], 'profile-ok': ['profile', 'My Team profile'],
  'prod-added': ['prod', 'Productions: tasks, reviews and being added to a department'], 'prod-task': ['prod', 'Productions: tasks, reviews and being added to a department'],
  'prod-due': ['prod', 'Productions: tasks, reviews and being added to a department'], 'prod-review': ['prod', 'Productions: tasks, reviews and being added to a department'],
  'prod-back': ['prod', 'Productions: tasks, reviews and being added to a department'], 'prod-ok': ['prod', 'Productions: tasks, reviews and being added to a department'],
  'prod-lead': ['prod', 'Productions: tasks, reviews and being added to a department'],
  'dues-receipt': ['dues', 'Dues: receipts and reminders'], 'dues-remind': ['dues', 'Dues: receipts and reminders'],
  'dues-claim': ['dues', 'Dues: receipts and reminders'], 'dues-declined': ['dues', 'Dues: receipts and reminders'], 'dues-cash': ['dues', 'Dues: receipts and reminders'],
  'feedback-update': ['feedback', 'Feedback: answers to what you sent'],
  'grad-soon': ['grad', 'People with a job who graduate soon'],
};
const SECURITY = ['email-confirm', 'email-changing', 'invite', 'reset', 'pw-changed', 'google-on', 'google-off', 'username', 'new-signin', 'access-off', 'access-on'];
const FROM_ACCOUNTS = SECURITY;

type D = Record<string, any>;
interface Made { subject: string; html: string; button?: [string, string]; after?: string }
const where = (d: D) => facts([['WHEN', esc(d.when)], ['DEVICE', esc(d.device)], ['NEAR', esc(d.near)]]);
const notYou = () => p(`If this was not you, reset your password and tell us at ${INFO}.`);
const reset: [string, string] = ['Reset my password', '/reset'];

/** "July 2027" for 2027-07; `later` months on. */
const monthName = (ym = '', later = 0) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + later, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const MAKE: Record<string, (d: D) => Made> = {
  'grad-soon': (d) => ({ subject: `${d.name} graduates in ${monthName(d.grad)}`, html: h1(`${esc(d.name)} graduates in ${monthName(d.grad)}`) + p(`Hi ${esc(d.first)},`) + p(`${esc(d.name)} moves to Alumni on 1 ${monthName(d.grad, 1)}. Right now ${esc(String(d.name ?? '').split(' ')[0])} is ${esc(((d.jobs ?? []) as string[]).join(' and '))}.`) + p('Hand these over before then, so nothing is left without someone in charge.'), button: ['Open Crew', '/#home'] }),
  'form-copy': (d) => ({ subject: 'We have your 24FPS member form', html: h1('We have your form') + p(`Hi ${esc(d.first)},`) + p('Thank you. This is what you sent. It appears on the Team page once it has been approved.') + facts(([['NAME', d.name], ['NICKNAME', d.nickname], ['STATUS', d.status], ['PROGRAMME', d.program], ['GRADUATION', d.grad ? monthName(d.grad) : ''], ['ROLE', d.role], ['SKILLS', d.skills], ['EMAIL', d.email], ['PORTFOLIO', d.portfolio], ['SOCIALS', d.socials]] as [string, string][]).map(([k, v]) => [k, esc(v).replace(/\n/g, '<br>')])) + box(esc(d.bio)), after: small(`Something wrong? Write to ${INFO}. If you did not fill in this form, you can ignore this email.`) }),
  'email-confirm': (d) => ({ subject: 'Confirm your new 24FPS sign-in email', html: h1('Confirm your new email') + p(`Hi ${esc(d.first)},`) + p('You asked to sign in to 24FPS Crew with this address. Press the button to finish.'), button: ['Use this email', d.link], after: small('This link works once, for 24 hours. If you did not ask for this, you can ignore this email.') }),
  'email-changing': (d) => ({ subject: 'Your 24FPS sign-in email is being changed', html: h1('Your sign-in email is being changed') + p(`Hi ${esc(d.first)},`) + p(`Someone signed in to your account asked to move it to <b>${esc(d.to)}</b>.`) + where(d) + p('If this was you, there is nothing to do here: open the email sent to the new address.', 'margin-top:20px') + p(`If it was not you, change your password now, which stops the change, and tell us at ${INFO}.`), button: reset }),
  // Google is offered only once it has been set up.
  invite: (d) => ({ subject: 'Welcome to the 24FPS Crew', html: h1('Welcome to the 24FPS Crew') + p(`Hi ${esc(d.first)},`) + p(`${d.accepted ? 'Your application was accepted. ' : ''}Set up your Crew account to get to the challenges, Crew chat, productions and dues.`) + p(`${d.google ? 'Sign in with Google or choose a password' : 'Choose a password'}. After that, fill in your profile so you appear on our Team page.`), button: ['Set up my account', d.link], after: small(`This link is only for ${esc(d.email)} and works for 7 days. If you were not expecting this email, you can ignore it.`) }),
  reset: (d) => ({ subject: 'Reset your 24FPS Crew password', html: h1('Reset your password') + p(`Hi ${esc(d.first)},`) + p(`Someone asked to reset the password${d.user ? ` for <b>@${esc(d.user)}</b>` : ''} on 24FPS Crew.`), button: ['Choose a new password', d.link], after: small('This link works once and for 24 hours. If you did not ask for this, you can ignore this email and your password stays the same.') }),
  'feedback-update': (d) => ({ subject: d.st === 'fixed' ? 'Your problem report is fixed' : `An update on your ${d.what}`, html: h1(d.st === 'fixed' ? 'Your problem report is fixed' : 'An update on your report') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} marked the ${esc(d.what)} you reported as ${esc(d.label)}.`) + quote(d.words) + (d.note ? p(`${esc(String(d.by).split(' ')[0])} wrote: ${esc(d.note)}`) : ''), button: ['Open 24FPS', d.link || '/'] }),
  'pw-changed': (d) => ({ subject: 'Your 24FPS Crew password was changed', html: h1('Your password was changed') + p(`Hi ${esc(d.first)},`) + p(`The password for your 24FPS Crew account <b>@${esc(d.user)}</b> was just changed.`) + where(d) + p('If this was you, there is nothing to do.', 'margin-top:20px') + p(`If it was not you, reset your password now and tell us at ${INFO}.`), button: reset }),
  'google-on': (d) => ({ subject: 'Google was connected to your 24FPS Crew account', html: h1('Google was connected to your account') + p(`Hi ${esc(d.first)},`) + p(`You can now sign in to 24FPS Crew with the Google account ${esc(d.google)}, as well as with your password.`) + where(d) + notYou(), button: reset }),
  'google-off': (d) => ({ subject: 'Google was disconnected from your 24FPS Crew account', html: h1('Google was disconnected from your account') + p(`Hi ${esc(d.first)},`) + p('You can no longer sign in to 24FPS Crew with Google. Sign in with your email and password instead.') + where(d) + notYou(), button: reset }),
  username: (d) => ({ subject: 'Your 24FPS username was changed', html: h1('Your username was changed') + p(`Hi ${esc(d.first)},`) + box(`@${esc(d.was)}&nbsp;&nbsp;&rarr;&nbsp;&nbsp;@${esc(d.user)}`) + p(`People now find and mention you as @${esc(d.user)}. You can change it again in 30 days.`) + notYou(), button: reset }),
  'new-signin': (d) => ({ subject: 'New sign-in to your 24FPS Crew account', html: h1('New sign-in to your account') + p(`Hi ${esc(d.first)},`) + p(`Your account <b>@${esc(d.user)}</b> was just used to sign in on a new device.`) + where(d) + p('If this was you, there is nothing to do.', 'margin-top:20px') + p('If it was not you, reset your password now. Then open Settings in Crew and choose Sign out everywhere else.'), button: reset }),
  'access-off': (d) => ({ subject: 'Your 24FPS Crew access was turned off', html: h1('Your Crew access was turned off') + p(`Hi ${esc(d.first)},`) + p('A coordinator turned off your access to 24FPS Crew, so you can no longer sign in to the challenges, Crew chat, productions or dues.') + p('Your profile on the 24FPS Team page is not affected.') + p(`If you think this is a mistake, write to ${INFO}.`) }),
  'access-on': (d) => ({ subject: 'Your 24FPS Crew access is back on', html: h1('Your Crew access is back on') + p(`Hi ${esc(d.first)},`) + p('You can sign in to 24FPS Crew again with the same account as before.'), button: ['Sign in to Crew', '/'] }),
  'app-received': (d) => ({ subject: 'We got your application to 24FPS', html: h1('We got your application') + p(`Hi ${esc(d.first)},`) + p('Thank you for wanting to join the 24FPS Crew. An admin will look at your application and reach out on WhatsApp to get to know you before you are officially welcomed in.') + box(`<b>What you sent</b><br>${[d.who, d.skills, d.portfolio].filter(Boolean).map(esc).join('<br>')}`) + p(`If anything in it is wrong, reply to ${INFO} and we will fix it.`) }),
  'profile-ok': (d) => ({ subject: 'Your profile is on the 24FPS Team page', html: h1('Your profile is live') + p(`Hi ${esc(d.first)},`) + p('A coordinator approved your profile, so it is now on the 24FPS Team page.'), button: ['See my Team page', d.slug ? `https://24fpsstudios.com/team/${d.slug}` : 'https://24fpsstudios.com/team'], after: small('You can change it any time from My profile in Crew.') }),
  challenge: (d) => ({ subject: `New challenge: ${d.title}`, html: h1(esc(d.title)) + p(`Hi ${esc(d.first)},`) + p('A new challenge is up on 24FPS Crew.') + facts([['DUE', esc(d.due)], ['SEND IN', 'A video, files or a link']]) + box(esc(d.brief)), button: ['Open the challenge', '/#classroom'] }),
  due: (d) => d.soon === false
    // A coordinator pressing Remind, whatever the date.
    ? { subject: `Reminder: ${d.title}`, html: h1('Your work is not in yet') + p(`Hi ${esc(d.first)},`) + p(`<b>${esc(d.title)}</b> is still waiting for you.`), button: ['Send it in', '/#classroom'] }
    : ({ subject: `Due tomorrow: ${d.title}`, html: h1('Due tomorrow') + p(`Hi ${esc(d.first)},`) + p(`<b>${esc(d.title)}</b> is due tomorrow, ${esc(d.due)}, and you have not sent it in yet.`), button: ['Send it in', '/#classroom'] }),
  feedback: (d) => ({ subject: `${d.by} gave you feedback on ${d.title}`, html: h1('New feedback on your work') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} wrote about what you sent in for <b>${esc(d.title)}</b>.`) + quote(d.words), button: ['Open it in Crew', '/#classroom'] }),
  again: (d) => ({ subject: `Please send ${d.title} again`, html: h1('Please send it again') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} asked you to send <b>${esc(d.title)}</b> again.`) + (d.words ? quote(d.words) : ''), button: ['Send it again', '/#classroom'] }),
  announcement: (d) => ({ subject: `${d.by}: ${String(d.words).slice(0, 80)}`, html: h1('New announcement') + p(`${esc(d.by)} posted on 24FPS Crew.`) + box(d.html), button: ['Open Crew', '/#home'] }),
  'ann-comment': (d) => ({ subject: `${d.by} commented on ${d.yours ? 'your' : 'an'} announcement`, html: h1('New comment') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} commented on ${d.yours ? 'your announcement' : 'an announcement you commented on'}.`) + box(`${esc(d.about)}<br>&ldquo;${esc(d.words)}&rdquo;`), button: ['Reply in Crew', '/#home'] }),
  chat: (d) => ({ subject: `${d.count} new ${d.count === 1 ? 'message' : 'messages'} on Crew chat`, html: h1('You have new messages') + p(`Hi ${esc(d.first)},`) + p('While you were away:') + box((d.lines as string[]).map(esc).join('<br>')), button: ['Open Crew chat', '/#messages'] }),
  'work-in': (d) => ({ subject: `${d.count} new ${d.count === 1 ? 'submission' : 'submissions'} for ${d.title}`, html: h1('New work to look at') + p(`Hi ${esc(d.first)},`) + p(`Since yesterday, ${d.count} ${d.count === 1 ? 'member' : 'members'} sent in <b>${esc(d.title)}</b>.`) + box(esc(d.names)), button: ['Open in Classroom', '/#classroom'] }),
  'prod-added': (d) => ({ subject: `You are in ${d.dept} on ${d.prod}`, html: h1('You joined a department') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} added you to <b>${esc(d.dept)}</b> on <b>${esc(d.prod)}</b>.`) + facts([['LEAD', esc(d.lead)], ['DUE', esc(d.due)]]) + p('The department has its own chat, brief, tasks and files in Crew.'), button: [`Open ${d.prod}`, '/#productions'] }),
  'prod-task': (d) => ({ subject: `New task: ${d.task}`, html: h1('You have a new task') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} gave you a task in <b>${esc(d.dept)}</b> on <b>${esc(d.prod)}</b>.`) + box(`<b>${esc(d.task)}</b>${d.due ? `<br>Due ${esc(d.due)}` : ''}`), button: ['Open the task', '/#productions'] }),
  'prod-due': (d) => ({ subject: `${d.task} is due tomorrow`, html: h1('Due tomorrow') + p(`Hi ${esc(d.first)},`) + p(`<b>${esc(d.task)}</b> in ${esc(d.dept)} on ${esc(d.prod)} is due tomorrow, ${esc(d.due)}. When it is ready, send it for review in Crew.`), button: ['Open the task', '/#productions'] }),
  'prod-review': (d) => ({ subject: `${String(d.by).split(' ')[0]} sent a task for review`, html: h1('Ready for your review') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} sent <b>${esc(d.task)}</b> for review in <b>${esc(d.dept)}</b>.`), button: ['Review it', '/#productions'], after: small('Approve it, or send it back with a note about what needs to change.') }),
  'prod-back': (d) => ({ subject: `${String(d.by).split(' ')[0]} sent ${d.task} back`, html: h1('A few changes first') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} looked at <b>${esc(d.task)}</b> and sent it back with a note.`) + quote(d.note), button: ['Open the task', '/#productions'] }),
  'prod-ok': (d) => ({ subject: 'Your task was approved', html: h1('Approved') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} approved <b>${esc(d.task)}</b> in ${esc(d.dept)} on ${esc(d.prod)}. Nice work.`), button: [`Open ${d.prod}`, '/#productions'] }),
  'prod-lead': (d) => ({ subject: `${d.dept} has no lead`, html: h1(`${esc(d.dept)} needs a new lead`) + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} no longer has Crew access, so <b>${esc(d.dept)}</b> on ${esc(d.prod)} has no working lead. Until you pick a new one, tasks sent for review in ${esc(d.dept)} come to the coordinators.`), button: ['Pick a new lead', '/#productions'] }),
  'dues-receipt': (d) => ({ subject: `Receipt ${d.receipt}: ${d.amount} for ${d.period}`, html: h1('Payment received') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} recorded your dues payment. Keep this email as your receipt.`) + facts([['RECEIPT', esc(d.receipt)], ['FOR', `${esc(d.period)} dues`], ['AMOUNT', esc(d.amount)], ['PAID ON', esc(d.date)], ['HOW', esc(d.how)], ['STILL OWED', esc(d.owed)]]), button: ['See your dues in Crew', '/#dues'] }),
  'dues-remind': (d) => ({ subject: `Your ${d.period} dues are due on ${d.due}`, html: h1('A reminder about dues') + p(`Hi ${esc(d.first)},`) + p(`You still owe <b>${esc(d.amount)}</b> for ${esc(d.period)}, due on ${esc(d.due)}.`) + p(`Pay ${esc(d.treasurer)}, the treasurer, in cash or by mobile money.`) + box(esc(d.payInfo)), button: ['See your dues in Crew', '/#dues'] }),
  'dues-handover': (d) => ({ subject: 'You are the 24FPS treasurer now', html: h1('Treasurer handover') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} handed the dues books over from ${esc(d.from)} to ${esc(d.to)} today. This is what you take over:`) + facts([['COLLECTED, ALL TIME', esc(d.got)], ['SPENT, ALL TIME', esc(d.spent)], ['IN HAND NOW', esc(d.bal)]]) + p('If the cash you received does not match the amount in hand, tell a coordinator today.'), button: ['Open Dues in Crew', '/#dues'] }),
  'dues-claim': (d) => ({ subject: `${d.who} says they paid ${d.amount} for ${d.period}`, html: h1('Someone says they paid') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.who)} says they paid you for ${esc(d.period)}.`) + facts([['AMOUNT', esc(d.amount)], ['PAID ON', esc(d.date)], ['HOW', esc(d.how)], ['REFERENCE', esc(d.ref)]]) + p('Check it against your mobile money or cash, then record it in Crew. Recording it sends their receipt.'), button: ['Record it in Crew', '/#dues'] }),
  'dues-declined': (d) => ({ subject: 'Your payment was marked as not received', html: h1('Your payment was not received') + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} marked the ${esc(d.amount)} you said you paid for ${esc(d.period)} as not received.`) + (d.why ? quote(d.why) : '') + p(`Check the reference and send it again in Crew, or talk to ${esc(String(d.by).split(' ')[0])}.`), button: ['Open Dues in Crew', '/#dues'] }),
  'dues-cash': (d) => ({ subject: `Did you pay ${d.amount} cash?`, html: h1(`Did you pay ${esc(d.amount)} cash?`) + p(`Hi ${esc(d.first)},`) + p(`${esc(d.by)} recorded ${esc(d.amount)} cash from you today for ${esc(d.period)}.`) + p('If that is right, say yes in Crew and your receipt goes out. If you did not pay it, say so there and the coordinators will see it.'), button: ['Answer in Crew', '/#dues'] }),
};

export const KINDS = Object.keys(MAKE);

export function build(kind: string, data: D, base = CREW): { subject: string; html: string; from: string } {
  const made = MAKE[kind](data);
  const button = made.button
    ? `<table cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0"><tr><td style="background:#E9295D;border-radius:999px"><a href="${esc(/^https?:/.test(made.button[1]) ? made.button[1] : base + made.button[1])}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#ffffff;text-decoration:none">${esc(made.button[0])}</a></td></tr></table>`
    : '';
  const sw = SWITCH[kind];
  const link = (href: string, t: string) => `<a href="${esc(base + href)}" style="color:#6B6B73;font-weight:800">${t}</a>`;
  const why = kind === 'form-copy' ? `You get this because this address was put on the 24FPS member form. Questions? Write to ${INFO}.`
    : SECURITY.includes(kind) ? `We send emails like this one to keep your account safe, so they cannot be turned off. Questions? Write to ${INFO}.`
    : sw ? `You get this because &ldquo;${sw[1]}&rdquo; is on in your Crew email settings. ${link(`/settings?off=${sw[0]}`, 'Turn these emails off')} · ${link('/settings#emails', 'All email settings')}<br>Replies to this address are not read. To reach us, write to ${INFO}.`
    : kind === 'app-received' ? `You get this because you applied to join 24FPS. Replies to this address are not read. To reach us, write to ${INFO}.`
    : `Questions? Write to ${INFO}.`;
  const foot = `<div style="margin-top:30px;padding-top:22px;border-top:1px solid #ECEAF0"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 12px 0 0;vertical-align:middle"><img src="${LOGO}" width="40" height="40" alt="24FPS" style="display:block;border:0;border-radius:10px"></td><td style="vertical-align:middle;font-size:13px;font-weight:700;color:#6B6B73">24FPS · <a href="https://24fpsstudios.com" style="color:#E9295D;text-decoration:none;font-weight:800">24fpsstudios.com</a></td></tr></table><p style="margin:14px 0 0;font-size:12px;line-height:1.6;font-weight:600;color:#8B8794">${why}</p></div>`;
  const html = `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:Raleway,Arial,Helvetica,sans-serif;color:#1A1A1A"><tr><td align="center"><table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:20px"><tr><td style="padding:36px 36px 30px">${made.html}${button}${made.after ?? ''}${foot}</td></tr></table></td></tr></table>`;
  return { subject: made.subject, html, from: FROM_ACCOUNTS.includes(kind) ? ACCOUNTS_FROM : NO_REPLY_FROM };
}

export interface To { email: string; first: string; account?: Pick<Account, 'prefs'> | null }

/** Sends one, unless they switched that kind off. A failed email is logged, never an error for the person doing the thing. */
export async function mail(env: any, kind: string, to: To | null | undefined, data: D = {}): Promise<boolean> {
  if (!to?.email || !MAKE[kind]) return false;
  const sw = SWITCH[kind];
  if (sw && to.account && !wants(to.account, sw[0])) return false;
  try {
    const sent = await sendEmail(env ?? {}, { to: to.email, ...build(kind, { first: to.first, ...data }) });
    if (!sent.ok) console.error('[mail]', kind, sent.error);
    return sent.ok;
  } catch (err) {
    console.error('[mail]', kind, err);
    return false;
  }
}
