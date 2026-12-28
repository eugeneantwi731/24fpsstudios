import type { APIRoute } from 'astro';
import { rateLimit, clientIp, tooManyRequests } from '../../../lib/rate-limit';
import { profileInput } from '../../../lib/admin/team-input';
import { acceptInvite, changeUsername, chooseFirstUsername, getAccount, requestReset, signIn, useReset } from '../../../lib/crew/accounts';
import { sendProfile, takeBack } from '../../../lib/crew/profile';
import { confirmEmailChange, requestEmailChange } from '../../../lib/crew/email-change';
import { crewEmail } from '../../../lib/crew/email';
import { later } from '../../../lib/crew/later';
import { mail } from '../../../lib/crew/mail';
import { disconnectGoogle } from '../../../lib/crew/google';
import { dropSubscription, saveSubscription, validSubscription } from '../../../lib/crew/push';
import { openReset } from '../../../lib/crew/accounts';
import { listDevices, signOutDevice, signOutOthers } from '../../../lib/crew/devices';
import { askDelete, changePassword, downloadData, savePrefs } from '../../../lib/crew/settings';
import { crewUrl, COOKIE, keepSignedIn, about, refuse, reply, setup, sidOf, signedIn } from '../../../lib/crew/web';
import { ADMIN_COOKIE, openOther, signOutEverywhere } from '../../../lib/admin/enter';
import { pairSignedIn } from '../../../lib/admin/link';
import { resolveSession } from '../../../lib/admin/sessions';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  const { params, request, url } = ctx;
  const { locals } = ctx;
  const form = await request.formData();
  const field = (n: string) => String(form.get(n) ?? '');
  const { env, db } = setup(locals);
  const action = params.action;
  const tooMany = () => !rateLimit(`crew:${action}:${clientIp(request)}`, 20, 15 * 60_000);

  if (action === 'signin') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const res = await signIn(db, env.SESSIONS, field('email'), field('password'));
    if (!res.ok) {
      if (res.reason === 'removed') return reply({ removed: true }, 403);
      return res.reason === 'wait' ? refuse('Too many wrong passwords. Wait 15 minutes, then try again.', 429) : refuse('That username or email and password do not match. If you joined with Google, use Continue with Google.', 401);
    }
    await keepSignedIn(ctx, res.account, field('keep') === 'on');
    await openOther(ctx, 'crew', res.account, false, field('keep') === 'on');
    return reply({ ok: true });
  }
  if (action === 'signout') {
    await signOutEverywhere(ctx);
    return reply({ ok: true });
  }
  if (action === 'welcome') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const res = await acceptInvite(db, field('token'), { username: field('username'), password: field('password') });
    if (!res.ok) return refuse(res.error);
    await keepSignedIn(ctx, res.account, true);
    await later(locals, mail(env, 'pw-changed', { email: res.account.email, first: res.account.first }, { user: res.account.username, ...about(request) }));
    return reply({ ok: true });
  }
  if (action === 'forgot') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const asked = await requestReset(db, field('email'));
    if (asked) {
      const sent = await crewEmail(env, 'reset', asked.account, crewUrl(url, `/reset?token=${asked.token}`));
      if (!sent.ok) console.error('[crew reset]', sent.error);
    }
    // The same answer either way, so this never reveals who has an account.
    return reply({ ok: true });
  }
  if (action === 'reset') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const who: any = await openReset(db, field('token'));
    const res = await useReset(db, field('token'), field('password'));
    const account = who?.account ?? who;
    if (res.ok && account?.email) await later(locals, mail(env, 'pw-changed', { email: account.email, first: account.first }, { user: account.username, ...about(request) }));
    return res.ok ? reply({ ok: true }) : refuse(res.error);
  }

  if (action === 'email-confirm') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const res = await confirmEmailChange(db, field('token'));
    return res.ok ? reply({ ok: true }) : refuse(res.error);
  }

  const me = await signedIn(ctx);
  if (!me) return refuse('Sign in again.', 401);
  if (action === 'first-username') {
    const res = await chooseFirstUsername(db, me.id, field('username'));
    return res.ok ? reply({ ok: true }) : refuse(res.error);
  }
  if (action === 'email-change') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    const res = await requestEmailChange(db, me.id, field('email'), field('password'));
    if (!res.ok) return refuse(res.error);
    const sent = await mail(env, 'email-confirm', { email: res.to, first: me.first }, { link: crewUrl(url, `/email?token=${res.token}`) });
    if (!sent) return refuse('The email could not be sent. Please try again in a minute.', 502);
    await later(locals, mail(env, 'email-changing', { email: res.from, first: me.first }, { to: res.to, ...about(request) }));
    return reply({ ok: true, to: res.to });
  }
  if (action === 'profile') {
    const res = await sendProfile(db, me.id, profileInput(form), field('grad'));
    return res.ok ? reply({ ok: true }) : refuse(res.error);
  }
  if (action === 'profile-undo') {
    await takeBack(db, me.id);
    return reply({ ok: true });
  }
  if (action === 'username') {
    const res = await changeUsername(db, me.id, field('username'));
    if (!res.ok) return refuse(res.error);
    const username = (await getAccount(db, me.id))!.username;
    if (username !== me.username) await later(locals, mail(env, 'username', { email: me.email, first: me.first }, { was: me.username, user: username }));
    return reply({ username });
  }
  if (action === 'prefs') {
    let patch: unknown;
    try { patch = JSON.parse(field('patch')); } catch { return refuse('That did not work.'); }
    await savePrefs(db, me.id, patch);
    return reply({ ok: true });
  }
  if (action === 'password') {
    if (tooMany()) return tooManyRequests('Too many tries. Wait 15 minutes.');
    // Signed in to the admin here too: a new password is for both.
    const staffToken = ctx.cookies.get(ADMIN_COOKIE)?.value;
    const staff = staffToken ? await resolveSession(db, env.SESSIONS, staffToken) : null;
    if (staff) {
      const { data } = await db.from('admin_users').select('email').eq('id', staff.id).maybeSingle();
      await pairSignedIn(db, staff.id, data?.email ?? '', me);
    }
    const res = await changePassword(db, me.id, field('current'), field('password'));
    if (!res.ok) return refuse(res.error);
    // Every other session ends; this device gets a new one.
    await signOutOthers(db, me.id, '');
    await keepSignedIn(ctx, res.account, true);
    await later(locals, mail(env, 'pw-changed', { email: me.email, first: me.first }, { user: me.username, ...about(request) }));
    return reply({ ok: true });
  }
  if (action === 'device-out' || action === 'devices-out') {
    const sid = await sidOf(ctx.cookies.get(COOKIE)!.value);
    if (action === 'device-out') await signOutDevice(db, me.id, Number(field('id')));
    else await signOutOthers(db, me.id, sid);
    return reply({ sessions: await listDevices(db, me.id, sid) });
  }
  if (action === 'push-on' || action === 'push-off') {
    let sub: any;
    try { sub = JSON.parse(field('subscription')); } catch { return refuse('That did not work.'); }
    if (action === 'push-off') await dropSubscription(db, me.id, String(sub?.endpoint ?? ''));
    else if (!validSubscription(sub)) return refuse('This browser cannot take notifications.');
    else await saveSubscription(db, me.id, sub);
    return reply({ ok: true });
  }
  if (action === 'google-off') {
    const res = await disconnectGoogle(db, me.id);
    if (!res.ok) return refuse(res.error);
    await later(locals, mail(env, 'google-off', { email: me.email, first: me.first }, about(request)));
    return reply({ ok: true });
  }
  if (action === 'my-data') return reply(await downloadData(db, me));
  if (action === 'delete-ask' || action === 'delete-undo') {
    await askDelete(db, me.id, action === 'delete-ask');
    return reply({ ok: true });
  }
  return refuse('Unknown action.', 404);
};
