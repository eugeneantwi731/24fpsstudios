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

export default {
  async email(message: Incoming, env: Env) {
    // Whatever happens to the filing, the email still reaches the inbox.
    try {
      const mail = await PostalMime.parse(message.raw);
      const res = await fetch(`${env.SITE}/api/inbound-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-inbound-secret': env.INBOUND_SECRET },
        body: JSON.stringify({ to: message.to, name: mail.from?.name || '', text: mail.text || plain(mail.html || '') }),
      });
      if (!res.ok) console.error('[replies] the site answered', res.status);
    } catch (err) {
      console.error('[replies]', err);
    }
    await message.forward(env.FORWARD_TO);
  },
};
