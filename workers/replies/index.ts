// Catches answers sent to reply+<message>@reply.24fpsstudios.com: files each one under
// its message in the admin, then passes the email on to the Zoho inbox as it arrived.
// Deploy: npx wrangler deploy -c workers/replies/wrangler.toml
import PostalMime from 'postal-mime';

interface Env { SITE: string; FORWARD_TO: string; INBOUND_SECRET: string }
interface Incoming { to: string; from: string; raw: ReadableStream; forward(to: string): Promise<void> }

const plain = (html: string) => html
  .replace(/<(style|script|blockquote)[\s\S]*?<\/\1>/gi, '')
  .replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

// Up to five files and 15 MB in all go to the admin; the inbox always gets everything.
function attached(list: { filename?: string | null; content: ArrayBuffer | string }[]) {
  let room = 15 * 1024 * 1024;
  return list.slice(0, 5).flatMap((a) => {
    const bytes = typeof a.content === 'string' ? new TextEncoder().encode(a.content) : new Uint8Array(a.content);
    if (!a.filename || bytes.length > room) return [];
    room -= bytes.length;
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return [{ name: a.filename, data: btoa(text) }];
  });
}

export default {
  async email(message: Incoming, env: Env) {
    // Whatever happens to the filing, the email still reaches the inbox.
    try {
      const mail = await PostalMime.parse(message.raw);
      const res = await fetch(`${env.SITE}/api/inbound-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-inbound-secret': env.INBOUND_SECRET },
        body: JSON.stringify({ to: message.to, name: mail.from?.name || '', text: mail.text || plain(mail.html || ''), files: attached(mail.attachments) }),
      });
      if (!res.ok) console.error('[replies] the site answered', res.status);
    } catch (err) {
      console.error('[replies]', err);
    }
    await message.forward(env.FORWARD_TO);
  },
};
