import { mail } from './mail';

export async function crewEmail(env: any, kind: 'invite' | 'reset', to: { email: string; first: string; username?: string }, link: string) {
  const ok = await mail(env, kind, { email: to.email, first: to.first }, { link, email: to.email, user: to.username ?? '' });
  return ok ? { ok: true as const } : { ok: false as const, error: 'The email could not be sent. Copy the link and send it another way.' };
}
