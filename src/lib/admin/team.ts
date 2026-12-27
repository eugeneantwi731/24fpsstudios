// The Team: profiles waiting for approval, and the people on the Team page.

import { record, registerUndo } from './history';
import { canDeleteContent, type Role } from './permissions';

export const CATEGORIES = { student: 'Student', alumni: 'Alumni', faculty: 'Faculty' } as const;
export const PLATFORMS: [string, string, string[]][] = [
  ['instagram', 'Instagram', ['instagram.com']], ['tiktok', 'TikTok', ['tiktok.com']], ['linkedin', 'LinkedIn', ['linkedin.com']],
  ['behance', 'Behance', ['behance.net']], ['dribbble', 'Dribbble', ['dribbble.com']], ['artstation', 'ArtStation', ['artstation.com']],
  ['youtube', 'YouTube', ['youtube.com', 'youtu.be']], ['vimeo', 'Vimeo', ['vimeo.com']], ['twitter', 'X / Twitter', ['x.com', 'twitter.com']],
  ['github', 'GitHub', ['github.com']], ['others', 'Others', []],
];
export const KEEP_DAYS = 30;

export interface ProfileInput {
  name: string; nickname: string; category: string; program: string; role: string;
  expertise: string[]; bio: string; email: string; portfolio: string; socials: string[];
  removePhoto?: boolean;
  /** A newly chosen picture, as a data URL. */
  photo?: string;
}
interface Actor { id: string; role: Role }
type Result = { ok: true; id?: string } | { ok: false; error: string };

async function must(query: any) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}
const fail = (error: string): Result => ({ ok: false, error });
const gone = 'That profile is no longer there.';
const norm = (t: string) => (t ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

const platform = (url: string) => {
  const host = url.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  return PLATFORMS.find(([, , hosts]) => hosts.some((h) => host === h || host.endsWith(`.${h}`)))?.[0] ?? 'others';
};

/** "instagram.com/ama" becomes a link that works; anything that is not a web address is left alone. */
const withHttps = (url: string) => (/^[a-z][a-z0-9+.-]*:/i.test(url) || !/^[\w-]+(\.[\w-]+)+(\/|$)/.test(url) ? url : `https://${url}`);

/** Puts a chosen picture in storage. Null when none was chosen. */
export async function upload(db: any, photo?: string): Promise<{ url: string | null; error?: string }> {
  if (!photo) return { url: null };
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(photo);
  if (!match || match[2].length > 4_000_000) return { url: null, error: 'That photo could not be used. Try a smaller JPG or PNG.' };
  const path = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`;
  const bucket = db.storage.from('member-photos');
  const { error } = await bucket.upload(path, Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)), { contentType: `image/${match[1]}` });
  if (error) throw new Error(error.message);
  return { url: bucket.getPublicUrl(path).data.publicUrl };
}

export function readProfile(input: ProfileInput) {
  const words = input.name.trim().split(/\s+/).filter(Boolean);
  const bio = input.bio.trim();
  const length = bio.split(/\s+/).filter(Boolean).length;
  const email = input.email.trim();
  const expertise = input.expertise.map((t) => t.trim()).filter(Boolean);
  const errors: string[] = [];
  if (!words.length) errors.push('Add their full name.');
  if (!Object.hasOwn(CATEGORIES, input.category)) errors.push('Choose a status.');
  if (!input.role.trim()) errors.push('Add their role or title.');
  if (!expertise.length) errors.push('Add at least one skill.');
  if (length < 10 || length > 240) errors.push(`The bio needs 10 to 240 words. It has ${length} now.`);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('This email address does not look right.');
  const socials: Record<string, string> = {};
  for (const typed of input.socials.map((u) => u.trim()).filter(Boolean)) {
    if (/\s/.test(typed)) {
      errors.push('A social link cannot have spaces in it.');
      continue;
    }
    const url = withHttps(typed);
    const key = platform(url);
    let name = key;
    for (let n = 2; socials[name]; n++) name = `${key}-${n}`;
    socials[name] = url;
  }
  const profile = {
    name: words.join(' '),
    initials: ((words[0]?.[0] ?? '') + (words.length > 1 ? words.at(-1)![0] : '')).toUpperCase(),
    nickname: input.nickname.trim() || null,
    category: input.category,
    program: input.program.trim() || null,
    role: input.role.trim(),
    expertise,
    bio,
    email,
    portfolio: input.portfolio.trim() && withHttps(input.portfolio.trim()),
    socials,
  };
  return { profile, errors };
}

/** Someone already on the team with the same email or name. */
export function findDuplicate<M extends { name: string; email?: string | null }>(waiting: { name: string; email?: string | null }, members: M[]): M | null {
  const email = norm(waiting.email ?? '');
  return members.find((m) => (email && norm(m.email ?? '') === email) || norm(m.name) === norm(waiting.name)) ?? null;
}

async function who(db: any, actor: Actor) {
  const row = await must(db.from('admin_users').select('name, username').eq('id', actor.id).maybeSingle());
  return row?.name || row?.username || 'Someone';
}
const find = (db: any, table: string, id: string) => must(db.from(table).select('*').eq('id', id).maybeSingle());
const entry = (actor: Actor, itemType: 'member' | 'submission', itemId: string, summary: string) =>
  ({ userId: actor.id, section: 'Team', itemType, itemId, summary });

/** Only the fields that differ, so undo touches nothing else. */
function changed(before: any, after: Record<string, unknown>) {
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
    || ((a ?? '') === '' && (b ?? '') === '');
  return Object.entries(after)
    .filter(([field, value]) => field !== 'initials' && !same(before[field], value))
    .map(([field, value]) => ({ field, before: before[field] ?? null, after: value }));
}

async function freeSlug(db: any, name: string) {
  const base = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';
  let slug = base;
  for (let n = 2; await must(db.from('members').select('id').eq('slug', slug).maybeSingle()); n++) slug = `${base}-${n}`;
  return slug;
}

async function createMember(db: any, by: string, profile: any, extra: Record<string, unknown>) {
  const row = await must(db.from('members').insert({
    ...profile, ...extra, slug: await freeSlug(db, profile.name), published_by: by, published_at: new Date().toISOString(),
  }).select('id').single());
  return row.id as string;
}

async function waiting(db: any, id: string) {
  const submission = await find(db, 'member_submissions', id);
  return submission?.status === 'pending' ? submission : null;
}

export async function saveSubmission(db: any, actor: Actor, id: string, input: ProfileInput): Promise<Result> {
  const submission = await waiting(db, id);
  if (!submission) return fail(gone);
  const { profile, errors } = readProfile(input);
  if (errors.length) return fail(errors[0]);
  const photo = await upload(db, input.photo);
  if (photo.error) return fail(photo.error);
  const next = { ...profile, ...(photo.url ? { photo_url: photo.url } : input.removePhoto ? { photo_url: null } : {}) };
  const changes = changed(submission, next);
  if (!changes.length) return { ok: true };
  await must(db.from('member_submissions').update(next).eq('id', id));
  await record(db, { ...entry(actor, 'submission', id, `edited ${profile.name}'s waiting profile`), changes });
  return { ok: true };
}

export async function approve(db: any, actor: Actor, id: string, input: ProfileInput, mergeInto?: string): Promise<Result> {
  const submission = await waiting(db, id);
  if (!submission) return fail(gone);
  const { profile, errors } = readProfile(input);
  if (errors.length) return fail(errors[0]);
  const target = mergeInto ? await find(db, 'members', mergeInto) : null;
  if (mergeInto && !target) return fail(gone);
  const by = await who(db, actor);
  const chosen = await upload(db, input.photo);
  if (chosen.error) return fail(chosen.error);
  const photo = chosen.url ?? (input.removePhoto ? null : submission.photo_url);
  let memberId: string;
  if (target) {
    await must(db.from('members').update({ ...profile, submission_id: id, ...(photo || input.removePhoto ? { photo_url: photo } : {}) }).eq('id', target.id));
    memberId = target.id;
  } else {
    memberId = await createMember(db, by, profile, { submission_id: id, photo_url: photo, published: true });
  }
  await must(db.from('member_submissions').update({ ...profile, status: 'approved', reviewed_by: by, reviewed_at: new Date().toISOString() }).eq('id', id));
  await record(db, { ...entry(actor, 'member', memberId, `approved ${profile.name}'s profile`), changes: [], noUndoReason: 'Hide or delete the profile from Team instead.' });
  return { ok: true, id: memberId };
}

export async function turnDown(db: any, actor: Actor, id: string): Promise<Result> {
  const submission = await waiting(db, id);
  if (!submission) return fail(gone);
  await must(db.from('member_submissions').update({ status: 'rejected', reviewed_by: await who(db, actor), reviewed_at: new Date().toISOString() }).eq('id', id));
  await record(db, { ...entry(actor, 'submission', id, `turned down ${submission.name}'s profile`), changes: [{ field: 'status', before: 'pending', after: 'rejected' }] });
  return { ok: true };
}

export async function addMember(db: any, actor: Actor, input: ProfileInput, shown: boolean): Promise<Result> {
  const { profile, errors } = readProfile(input);
  if (errors.length) return fail(errors[0]);
  const photo = await upload(db, input.photo);
  if (photo.error) return fail(photo.error);
  const id = await createMember(db, await who(db, actor), profile, { published: shown, photo_url: photo.url });
  await record(db, { ...entry(actor, 'member', id, `added ${profile.name} to the team`), changes: [], noUndoReason: 'Delete the profile from Team instead.' });
  return { ok: true, id };
}

export async function saveMember(db: any, actor: Actor, id: string, input: ProfileInput, shown: boolean): Promise<Result> {
  const member = await find(db, 'members', id);
  if (!member || member.deleted_at) return fail(gone);
  const { profile, errors } = readProfile(input);
  if (errors.length) return fail(errors[0]);
  const photo = await upload(db, input.photo);
  if (photo.error) return fail(photo.error);
  const next = { ...profile, published: shown, ...(photo.url ? { photo_url: photo.url } : input.removePhoto ? { photo_url: null } : {}) };
  const changes = changed(member, next);
  if (!changes.length) return { ok: true };
  await must(db.from('members').update(next).eq('id', id));
  await record(db, { ...entry(actor, 'member', id, `edited ${profile.name}'s profile`), changes });
  return { ok: true };
}

export async function removeMember(db: any, actor: Actor, id: string): Promise<Result> {
  if (!canDeleteContent(actor.role)) return fail('Only an admin can delete a profile.');
  const member = await find(db, 'members', id);
  if (!member || member.deleted_at) return fail(gone);
  await must(db.from('members').update({ published: false, was_published: member.published, deleted_at: new Date().toISOString() }).eq('id', id));
  await record(db, { ...entry(actor, 'member', id, `deleted ${member.name}'s profile`), changes: [], noUndoReason: `Restore it from Team within ${KEEP_DAYS} days.` });
  return { ok: true };
}

export async function restoreMember(db: any, actor: Actor, id: string): Promise<Result> {
  if (!canDeleteContent(actor.role)) return fail('Only an admin can restore a profile.');
  const member = await find(db, 'members', id);
  if (!member?.deleted_at) return fail(gone);
  await must(db.from('members').update({ published: member.was_published !== false, deleted_at: null }).eq('id', id));
  await record(db, { ...entry(actor, 'member', id, `restored ${member.name}'s profile`), changes: [], noUndoReason: 'Delete it again from Team.' });
  return { ok: true };
}

export const deletedFor = (deletedAt: string) => new Date(new Date(deletedAt).getTime() + KEEP_DAYS * 86_400_000);

/** Removes for good anyone deleted more than 30 days ago, and returns the rest. */
export async function purgeDeleted<M extends { id: string; deleted_at?: string | null; submission_id?: string | null }>(db: any, members: M[], now = new Date()): Promise<M[]> {
  const left: M[] = [];
  for (const m of members) {
    if (!m.deleted_at || deletedFor(m.deleted_at) > now) { left.push(m); continue; }
    await must(db.from('members').delete().eq('id', m.id));
    if (m.submission_id) await must(db.from('member_submissions').delete().eq('id', m.submission_id));
  }
  return left;
}

const revert = (table: string) => async (db: any, id: string, changes: { field: string; before: unknown }[]) => {
  await must(db.from(table).update(Object.fromEntries(changes.map((c) => [c.field, c.before]))).eq('id', id));
};
registerUndo('member', revert('members'));
registerUndo('submission', revert('member_submissions'));
/** Their link to change the profile stays open this long. */
export const ASK_DAYS = 14;
const TOKEN = /^[0-9a-f]{32}$/;

export async function askForChanges(db: any, actor: Actor, id: string, token: string): Promise<Result> {
  const submission = await waiting(db, id);
  if (!submission) return fail(gone);
  if (!TOKEN.test(token)) return fail('That link is not valid.');
  const { name, nickname, category, program, role, expertise, bio, email, portfolio, socials, photo_url } = submission;
  const prev = { name, nickname, category, program, role, expertise, bio, email, portfolio, socials, photo_url };
  await must(db.from('member_submissions').update({ edit_token: token, asked_at: new Date().toISOString(), prev }).eq('id', id));
  await record(db, { ...entry(actor, 'submission', id, `asked ${name} to change their profile`), changes: [], noUndoReason: 'The request has gone out.' });
  return { ok: true };
}

/** The waiting profile a link opens, if it is still open. */
export async function openRequest(db: any, token: string, now = new Date()) {
  if (!TOKEN.test(token)) return null;
  const row = await must(db.from('member_submissions').select('*').eq('edit_token', token).maybeSingle());
  const open = row?.status === 'pending' && row.asked_at && now.getTime() - new Date(row.asked_at).getTime() < ASK_DAYS * 86_400_000;
  return open ? row : null;
}

export async function resubmit(db: any, token: string, input: ProfileInput, now = new Date()): Promise<Result> {
  const row = await openRequest(db, token, now);
  if (!row) return fail('This link has closed. Ask us for a new one.');
  const { profile, errors } = readProfile(input);
  if (errors.length) return fail(errors[0]);
  const photo = await upload(db, input.photo);
  if (photo.error) return fail(photo.error);
  await must(db.from('member_submissions').update({ ...profile, ...(photo.url ? { photo_url: photo.url } : {}), asked_at: null }).eq('id', row.id));
  return { ok: true, id: row.id };
}
