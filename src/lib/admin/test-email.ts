// "Send me a test email": to the person's own saved address, with the real reason if it fails.

type Send = (m: { to: string; subject: string; html: string }) => Promise<{ ok: boolean; error?: string }>;

export async function testEmail(db: any, userId: string, send: Send) {
  const { data, error } = await db.from('admin_users').select('email').eq('id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.email) return { ok: false, message: 'No email is saved on your account. Add it, press Save changes, then try again.' };
  const sent = await send({ to: data.email, subject: 'Test email from the 24fps admin', html: '<p>Email from your admin is working.</p>' });
  return sent.ok
    ? { ok: true, message: `Sent to ${data.email}. Check your inbox and spam folder.` }
    : { ok: false, message: sent.error ?? 'That did not send.' };
}
