import { readRow } from '../../lib/admin/access';
import { resolveSession } from '../../lib/admin/sessions';
// Crew: one page for signing in, the welcome link, new passwords and My profile.
import type { APIRoute } from 'astro';
import page from '../../crew-ui/crew.html?raw';
import notice from '../../admin-ui/notice.js?raw';
import extras from '../../admin-ui/chat-extras.js?raw';
import camera from '../../admin-ui/chat-camera.js?raw';
import more from '../../admin-ui/more.js?raw';
import formatTools from '../../admin-ui/format-tools.js?raw';
import calls from '../../admin-ui/calls.js?raw';
import bounce from '../../admin-ui/bounce.js?raw';
import password from '../../admin-ui/password.js?raw';
import about from '../../admin-ui/about.js?raw';
import { releaseScript } from '../../lib/version';
import empty from '../../admin-ui/empty.css?raw';
import composer from '../../admin-ui/composer.css?raw';
import direction from '../../styles/direction.css?raw';
import weakNetwork from '../../admin-ui/weak-network.js?raw';
import backCloses from '../../admin-ui/back-closes.js?raw';
import typedFormat from '../../admin-ui/typed-format.js?raw';
import chatPanel from '../../admin-ui/chat-panel.js?raw';
import emojiSearch from '../../admin-ui/emoji-search.js?raw';
import keepPlace from '../../admin-ui/keep-place.js?raw';
import { sendIcons } from '../../lib/send-icon';
import tour from '../../crew-ui/tour.js?raw';
import notifyAsk from '../../crew-ui/notify-ask.js?raw';
import { openEmailChange } from '../../lib/crew/email-change';
import { listAccounts, usernameIdeas, openInvite, openReset } from '../../lib/crew/accounts';
import { myProfile } from '../../lib/crew/profile';
import { screenFor } from '../../lib/crew/roster';
import { presence } from '../../lib/crew/chat-room';
import { googleReady } from '../../lib/crew/google';
import { pushReady } from '../../lib/crew/push';
import { num } from '../../lib/crew/classroom';
import { streamPage, withLoader } from '../../lib/stream-page';
import { externalise } from '../../lib/app-files';
import { listDevices } from '../../lib/crew/devices';
import { COOKIE, crewUrl, setup, sidOf, signedIn } from '../../lib/crew/web';

export const prerender = false;

// The page without anyone's data, made once: signed in, the sign-in screen is already put away so it never flashes.
const shells: Record<string, string> = {};
export const crewShell = (isIn: boolean) => shells[String(isIn)] ??= externalise(
  sendIcons(isIn ? page.replace('<div class="login" id="login">', '<div class="login" id="login" hidden>') : page)
    .replace('</head>', () => `${SHARE}<style>${empty}${composer}${direction}</style><script>${weakNetwork}</script><script>${backCloses}</script><script>${typedFormat}</script><script>${notice}</script><script>${more}</script><script>${formatTools}</script><script>${extras}</script><script>${camera}</script><script>${emojiSearch}</script><script>${chatPanel}</script><script>${calls}</script><script>${tour}</script><script>${notifyAsk}</script><script>${keepPlace}</script><script>${bounce}</script><script>${password}</script><script>${releaseScript}</script><script>${about}</script></head>`), '/api/crew/app/');

const KIND: Record<string, string> = { student: 'Student', alumni: 'Alumni', faculty: 'Faculty' };
const COLOURS = ['pink', 'teal', 'yellow', 'purple'];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => [...w][0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();

/** What a shared link to the Crew app shows. Added here because crew.html is rebuilt from the design. */
const SHARE = '<meta property="og:site_name" content="24FPS"><meta property="og:title" content="24FPS Crew">'
  + '<meta property="og:description" content="The app for members of 24FPS, the animation studio at KNUST.">'
  + '<meta property="og:image" content="https://24fpsstudios.com/images/og/crew.png"><meta name="twitter:card" content="summary_large_image">';

/** A stored profile as the screen holds it. */
function shape(row: any, grad: string, fallback: any) {
  const words = String(row?.name ?? fallback.name).trim().split(/\s+/);
  return {
    id: 1, first: words[0] ?? '', other: words.slice(1, -1).join(' '), last: words.length > 1 ? words.at(-1) : '',
    nick: row?.nickname ?? '', role: row?.role ?? '', cat: row?.category ?? fallback.cat, color: COLOURS[0],
    tags: row?.expertise ?? [], email: row?.email ?? fallback.email, photo: row?.photo_url ?? '', socials: Object.values(row?.socials ?? {}),
    program: row?.program ?? fallback.program, bio: row?.bio ?? '', portfolio: row?.portfolio ?? '', slug: row?.slug ?? '', grad,
  };
}

export const GET: APIRoute = async (ctx) => {
  const { locals, url, params, redirect } = ctx;
  const { db } = setup(locals);
  const path = String(params.path ?? '');
  const home = new URL(crewUrl(url, '/')).pathname;
  const token = url.searchParams.get('invite') ?? url.searchParams.get('token') ?? '';
  const env: any = (locals as any).runtime?.env;
  const data: any = { google: googleReady(env), googleNote: url.searchParams.get('google') ?? '', auth: { google: false, pw: true }, home, token, signedIn: false, members: [], CW: [], CW_DEL: [], CW_GROUPS: [], ANN: [], NTF: { seen: {} }, pm: null, pending: null, prefs: {}, DUES: null, staff: [], PJ: [], presence: {}, noReceipts: [], MB_NOTES: {}, rule: null, asked: null, sessions: [], me: { mid: null, coord: false, isAdmin: false, name: '', first: '', ini: '', role: '', email: '' } };

  // What a signed-in screen needs from the database is gathered while the page is already on its way.
  let gather = async () => {};
  if (path === 'welcome') {
    const account = await openInvite(db, token);
    if (account) data.invite = { first: account.first, last: account.last, email: account.email, cat: account.cat, program: account.program, grad: account.grad, uname: account.username };
    else data.inviteGone = true;
    if (account) {
      const { data: card } = account.memberId ? await db.from('members').select('nickname').eq('id', account.memberId).maybeSingle() : { data: null };
      data.invite.ideas = usernameIdeas(account.first, account.last, card?.nickname ?? '', (await listAccounts(db)).filter((a) => a.id !== account.id).map((a) => a.username));
    }
  } else if (path === 'email') {
    // Opening the link changes nothing: they press the button, so a mail scanner cannot.
    const found = await openEmailChange(db, token);
    if (found) data.newEmail = found.to;
    else data.emailGone = true;
  } else if (path === 'reset') {
    if (await openReset(db, token)) data.reset = true;
    else data.resetGone = true;
  } else {
    const account = await signedIn(ctx);
    // A typed address such as /profile is the same page.
    // A challenge's own link opens it, after signing in if need be.
    const shared = /^c\/(\d+)$/.exec(path)?.[1];
    if (shared) return redirect(`${home}#classroom/${shared}`);
    // "Turn these emails off" in an email.
    if (path === 'settings' && account) return redirect(`${home}${url.search}#settings`);
    // Already signed in and sent here by the website's Sign in: straight back.
    const back = url.searchParams.get('back') ?? '';
    if (account && /^https:\/\/(www\.)?24fpsstudios\.com(\/|$)/.test(back)) return redirect(back);
    if (!account && path) return redirect(home + url.search);
    if (account) {
      data.signedIn = true;
      gather = async () => {
      const { member, waiting } = await myProfile(db, account);
      const { data: grads } = await db.from('admin_store').select('data').eq('key', 'grad').maybeSingle();
      const grad = grads?.data ?? {};
      const fallback = { name: `${account.first} ${account.last}`, cat: account.cat, email: account.email, program: account.program };
      const pm: any = shape(member, grad[member?.id] ?? account.grad, fallback);
      if (!member) pm.isNew = true;
      const name = `${pm.first} ${pm.last}`.trim();
      pm.uname = account.username;
      // Joined with Google: the next screen asks for a username.
      if (account.pickName) {
        const taken = (await listAccounts(db)).filter((a) => a.id !== account.id).map((a) => a.username);
        data.pickName = { first: account.first, uname: account.username, ideas: usernameIdeas(account.first, account.last, member?.nickname ?? '', taken) };
      }
      data.prefs = account.prefs ?? {};
      data.auth = { google: !!account.google, pw: !!account.passwordHash };
      // Signed in to the admin with the same email: they may well have a password there already.
      const staffToken = ctx.cookies.get('admin_session')?.value;
      const signedStaff = !account.passwordHash && staffToken ? await resolveSession(db, env.SESSIONS, staffToken) : null;
      if (signedStaff) {
        const { data: row } = await db.from('admin_users').select('email').eq('id', signedStaff.id).maybeSingle();
        data.auth.staff = row?.email?.trim().toLowerCase() === account.email;
      }
      data.year = (await readRow(db, 'year'))?.month ?? 8;
      data.vapid = pushReady(env) ? env.VAPID_PUBLIC_KEY : '';
      data.asked = account.deleteAsked ? new Date(account.deleteAsked).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : null;
      data.sessions = await listDevices(db, account.id, await sidOf(ctx.cookies.get(COOKIE)!.value));
      data.pm = pm;
      data.pending = waiting ? shape(waiting, grad[waiting.id] ?? pm.grad, fallback) : null;
      const { viewer, people, admin, members, DUES, staff, PJ, MB_NOTES, rule, CW, CW_DEL, CW_GROUPS, ANN, NTF } = await screenFor(db, account);
      const mid = num(viewer.uid);
      pm.id = mid;
      Object.assign(data, { CW, CW_DEL, CW_GROUPS, ANN, NTF, MB_NOTES, rule, DUES, staff, PJ });
      const who = await presence(db, people);
      Object.assign(data, { presence: who.on, noReceipts: who.noReceipts });
      const mine = members.find((m) => m.id === mid)?.photo || pm.photo;
      data.members = members.map((m) => (m.id === mid ? { ...m, ...pm, photo: mine, uname: account.username, shown: true, lead: m.lead } : m));
      // Coordinators are known by name on these screens; members and faculty by number.
      const co = !!viewer.co, fac = !co && viewer.staff;
      // A title stays with the surname: "Dr Mensah".
      const first = fac && /^(Dr|Prof|Mr|Mrs|Ms)\.?$/i.test(pm.first) ? `${pm.first} ${pm.last}` : pm.nick || pm.first;
      data.me = { mid: co ? null : mid, coord: co, fac, isAdmin: admin, name: co ? viewer.name : name, first, ini: initials(name), role: co ? 'Coordinator' : KIND[pm.cat] ?? 'Member', email: account.email, photo: mine };
      };
    }
  }
  const whole = withLoader(crewShell(!!data.signedIn), 'Opening Crew', '/images/crew-icon-192.png', '/images/sticker-crew.svg');
  return streamPage(whole, '/*CREW*/', async () => {
    await gather();
    return JSON.stringify(data).replace(/</g, '\\u003c');
  });
};
