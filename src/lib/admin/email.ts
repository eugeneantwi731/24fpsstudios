// Account emails, sent through Brevo, or the info@ Zoho mailbox without a Brevo key. Tables and inline styles only, so Gmail,
// Outlook and phones show them the same. The layout follows the prototype.

import type { Role } from './permissions';

// Who an email is from. Each is an alias on the info@ mailbox in Zoho; until one is
// added there, its emails go from info@ as before.
export const ACCOUNTS_FROM = 'accounts@24fpsstudios.com';
export const NO_REPLY_FROM = 'no-reply@24fpsstudios.com';

const LOGO = 'https://24fpsstudios.com/images/email/24fps-email-logo.png';

const esc = (t: string) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface Sender {
  name: string;
  roleLine: string;
}

export function signature(u: Sender): string {
  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Raleway,Arial,Helvetica,sans-serif;color:#1A1A1A;border-collapse:collapse"><tr>
  <td style="padding:0 14px 0 0;vertical-align:middle"><a href="https://24fpsstudios.com"><img src="${LOGO}" width="56" height="56" alt="24fps" style="display:block;border:0;border-radius:12px"></a></td>
  <td style="vertical-align:middle">
    <div style="font-size:16px;font-weight:800;line-height:1.25">${esc(u.name)}</div>
    <div style="font-size:13px;font-weight:600;color:#6B6B73;margin-top:3px">${esc(u.roleLine)} · <a href="https://24fpsstudios.com" style="color:#E9295D;text-decoration:none;font-weight:800">24fpsstudios.com</a></div>
  </td></tr></table>`;
}

export const paragraph = (t: string, style = '') =>
  `<p style="margin:14px 0 0;font-size:15px;line-height:1.6;font-weight:500;color:#1A1A1A;${style}">${t}</p>`;
export const heading = (t: string) => `<h1 style="margin:0;font-size:24px;font-weight:900;letter-spacing:-.4px">${t}</h1>`;
export const button = (href: string, t: string) =>
  `<table cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0"><tr><td style="background:#E9295D;border-radius:999px"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#ffffff;text-decoration:none">${t}</a></td></tr></table>`;
const SMALL = 'font-size:13px;color:#6B6B73;margin-top:22px';

/** The white card every admin email sits on. */
export const layout = (body: string, sender: Sender) => `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:Raleway,Arial,Helvetica,sans-serif;color:#1A1A1A"><tr><td align="center">
  <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:20px"><tr><td style="padding:36px 36px 30px">
    ${body}
    <div style="margin-top:30px;padding-top:22px;border-top:1px solid #ECEAF0">${signature(sender)}</div>
  </td></tr></table></td></tr></table>`;

export interface AccountPerson {
  first: string;
  user: string;
  role: Role | 'coordinator';
  by: string;
  link: string;
  sender: Sender;
  /** An admin reset it: the old password no longer works. */
  byAdmin?: boolean;
}

export function accountEmail(kind: 'invite' | 'reset', p: AccountPerson): { subject: string; html: string; from: string } {
  const invite = kind === 'invite';
  const subject = invite ? 'You have been added to the 24fps admin' : 'Reset your 24fps admin password';
  const access = p.role === 'coordinator'
    ? 'a <b>Coordinator</b>, so you can add and change content, publish it and handle join applications'
    : p.role === 'editor'
    ? 'an <b>Editor</b>, so you can add and change content on the site'
    : 'an <b>Admin</b>, so you can manage everything, including people';
  const body = invite
    ? heading(subject)
      + paragraph(`Hi ${esc(p.first)},`)
      + paragraph(`${esc(p.by)} added you to the 24fps admin as ${access}.`)
      + paragraph(`Your username is <b>@${esc(p.user)}</b>.`)
      + button(p.link, 'Set your password')
      + paragraph('This link works for 7 days. If you were not expecting this email, you can ignore it.', SMALL)
    : heading('Reset your password')
      + paragraph(`Hi ${esc(p.first)},`)
      + paragraph(p.byAdmin
        ? `${esc(p.by)} reset the password for <b>@${esc(p.user)}</b> on the 24fps admin. Your old password no longer works.`
        : `Someone asked to reset the password for <b>@${esc(p.user)}</b> on the 24fps admin.`)
      + button(p.link, 'Choose a new password')
      + paragraph(p.byAdmin
        ? 'This link works for one hour. After that, use "Forgot it?" on the sign-in screen for a new one.'
        : 'This link works for one hour. If you did not ask for this, you can ignore this email and your password stays the same.', SMALL);
  return { subject, html: layout(body, p.sender), from: ACCOUNTS_FROM };
}

interface Mailbox { SMTP_PASSWORD?: string; SMTP_USER?: string; SMTP_HOST?: string }

export async function sendEmail(
  env: Mailbox & { BREVO_API_KEY?: string },
  message: { to: string; subject: string; html: string; replyTo?: string; from?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!env.BREVO_API_KEY) return sendWithZoho(env, message);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: '24fps', email: message.from || 'info@24fpsstudios.com' },
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
      }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `Email service replied ${res.status}.` };
  } catch {
    return { ok: false, error: 'Could not reach the email service.' };
  }
}

async function sendWithZoho(
  env: Mailbox,
  message: { to: string; subject: string; html: string; replyTo?: string; from?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!env.SMTP_PASSWORD) return { ok: false, error: 'Email is not set up yet: SMTP_PASSWORD is missing in Cloudflare.' };
  const user = env.SMTP_USER || 'info@24fpsstudios.com';
  // Zoho uses one server for paid mailboxes and another for free ones.
  const hosts = env.SMTP_HOST ? [env.SMTP_HOST] : ['smtppro.zoho.com', 'smtp.zoho.com'];
  const failed = (err: unknown) => {
    console.error('[email] Zoho send failed:', err);
    // Only signed-in admins ever see this reason; public pages just log it.
    return { ok: false as const, error: `Could not send through Zoho: ${String((err as Error)?.message ?? err).slice(0, 200)}` };
  };
  try {
    // Loaded here because it needs Cloudflare's sockets, which only exist when deployed.
    const { WorkerMailer } = await import('worker-mailer');
    let mailer, refused;
    for (const host of hosts) {
      try {
        mailer = await WorkerMailer.connect({ host, port: 465, secure: true, authType: 'plain', credentials: { username: user, password: env.SMTP_PASSWORD } });
        break;
      } catch (err) {
        refused = err;
      }
    }
    if (!mailer) return failed(refused);
    // Zoho turns away a sender that is not an alias of the mailbox yet.
    await mailer.send({ from: { name: '24fps', email: message.from || user }, to: { email: message.to }, subject: message.subject, html: message.html, ...(message.replyTo ? { reply: { name: '24fps', email: message.replyTo } } : {}) });
    return { ok: true };
  } catch (err) {
    if (message.from) return sendWithZoho(env, { ...message, from: undefined });
    return failed(err);
  }
}

/** What someone typed, as email paragraphs. */
export const paragraphs = (body: string) => body.trim().split(/\n{2,}/)
  .map((p) => `<p style="margin:0 0 14px;font:500 15px/1.6 Arial,sans-serif;color:#1A1A1A">${esc(p).replace(/\n/g, '<br>')}</p>`)
  .join('');
