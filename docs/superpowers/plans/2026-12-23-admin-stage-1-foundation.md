# Admin Rebuild Stage 1 (Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new admin shell with sign-in, account emails, three roles, People and access, Your account and History, running on a preview link against a test database.

**Architecture:** Astro server pages under `src/pages/admin/` (replacing the old ones on this branch), with rules in plain TypeScript under `src/lib/admin/` so they can be tested without a browser. Every write goes through an API route that checks the role, validates, saves and records history. The middleware serves the admin at the root of the admin host.

**Tech Stack:** Astro 5, Cloudflare Pages, Supabase, Cloudflare KV, Brevo HTTP API, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-admin-rebuild-design.md`, plus the handover and `24fps-admin.html` it names (in `C:\Users\Eugene Antwi\Downloads\`). Copy layout, wording and styles from the prototype.

## Global Constraints

- Branch `admin-rebuild` only. Never push to `main`.
- Preview and local runs use the test database, never production.
- Database changes only add things. SQL lives in `supabase/migrations/`.
- Roles: `main_admin`, `admin`, `editor`. Enforced on the server.
- Passwords: at least 8 characters, entered twice. Keep the hash format in `src/lib/auth.ts`.
- Invite links last 7 days, reset links 1 hour.
- Email sender: `24fps <info@24fpsstudios.com>`. Logo: `https://24fpsstudios.com/images/email/24fps-email-logo.png`, never embedded.
- Commit messages carry no AI attribution.

## Review Focus

1. An admin tries to edit, demote, reset or remove the main admin: refused (Task 6).
2. Someone removed, demoted or reset while signed in: the next request reflects it (Task 3).
3. An invite or reset link used twice, expired or superseded: the expired screen (Task 4).
4. Brevo is down while adding a person: the person is created, the failure is shown, the invite can be resent (Tasks 4, 6).
5. A preview deployment reaching production data, including the public member form: must not happen (Task 2).

## Needs the owner before Task 2 or 4

- A Supabase project for testing (Task 2).
- A KV namespace for preview sessions (Task 2).
- A Brevo API key and `info@24fpsstudios.com` verified as sender (Task 4).
- The email logo file. `public/images/email/` does not exist yet (Task 4).

---

### Task 1: Test setup and permissions

**Files:** Modify `package.json`. Create `src/lib/admin/permissions.ts`, `tests/admin/permissions.test.ts`.

**Interfaces, produces:**
- `type Role = 'main_admin' | 'admin' | 'editor'`
- `isAdmin(role: Role): boolean`
- `canManage(actor: {id: string; role: Role}, target: {id: string; role: Role}): boolean`
- `canDeleteContent(role: Role): boolean`

- [ ] Add `vitest` as a dev dependency and the script `"test": "vitest run"`.
- [ ] Write the failing tests:

```ts
expect(isAdmin('main_admin')).toBe(true);
expect(isAdmin('editor')).toBe(false);
expect(canManage({id:'a',role:'admin'}, {id:'m',role:'main_admin'})).toBe(false);
expect(canManage({id:'m',role:'main_admin'}, {id:'a',role:'admin'})).toBe(true);
expect(canManage({id:'e',role:'editor'}, {id:'f',role:'editor'})).toBe(false);
expect(canDeleteContent('editor')).toBe(false);
```

- [ ] Run `npm test`, expect failure. Implement. Run again, expect pass.
- [ ] Commit: `Add admin permission rules and test setup`.

### Task 2: Test database, migrations and preview environment

**Files:** Create `supabase/migrations/0000_baseline.sql`, `supabase/migrations/0001_admin_foundation.sql`, `.env.example`, `scripts/seed-test.mjs`. Modify `wrangler.toml`, `src/env.d.ts`, `.gitignore` if needed.

**Interfaces, produces:**
- `admin_users` gains `name, email, photo_url, role_line, notify_apps, notify_messages, notify_profiles, notify_when ('now'|'daily'), must_change_password bool, session_version int default 1, last_sign_in, updated_at, updated_by`. `email` is unique ignoring case. Role check allows the three roles.
- `account_tokens(id, admin_id, kind 'invite'|'reset', token_hash unique, expires_at, used_at, created_at)`
- `history(id, user_id, section, item_type, item_id, summary, diff jsonb, undoable bool, no_undo_reason, undid uuid, undone_by uuid, created_at, updated_at, updated_by)`
- KV binding `SESSIONS`; variables `BREVO_API_KEY`, `ADMIN_BASE_URL`.

- [ ] Export the production schema (structure only, no rows) into `0000_baseline.sql`, including constraints and storage buckets. Use the Supabase connector or dashboard.
- [ ] Write `0001_admin_foundation.sql` with row level security enabled and no public policies on the new tables. Do not promote anyone to `main_admin` here; that belongs to the swap.
- [ ] Apply both to the test project. Write `seed-test.mjs` to create one user per role; it refuses to run if the URL contains `nxhtannzwwrlgfgdxnvw` (production).
- [ ] Add `[env.preview]` to `wrangler.toml` with the test URL, test anon key and preview KV id. Secrets are set in the Cloudflare preview environment by the owner.
- [ ] Verify: `npm run build`, then `grep -r nxhtannzwwrlgfgdxnvw dist` for a preview build. Any hit in browser code (the member form reads its URL at build time) must be fixed before pushing the branch.
- [ ] Commit: `Add test database migrations and preview environment`.

### Task 3: Sessions, sign-in and addresses

**Files:** Create `src/lib/admin/sessions.ts`, `src/lib/admin/routing.ts`, `tests/admin/sessions.test.ts`, `tests/admin/routing.test.ts`. Modify `src/middleware.ts`, `src/lib/admin-auth.ts`, `src/pages/api/admin/login.ts`, `logout.ts`.

**Interfaces:**
- Consumes `Role`.
- Produces `createSession(kv, user: {id; session_version}, persistent: boolean): Promise<string>`, `readSession(kv, token): Promise<{userId; version} | null>`, `destroySession(kv, token): Promise<void>`.
- Produces `routeFor(host: string, pathname: string): {kind: 'pass'} | {kind: 'rewrite'; to: string} | {kind: 'redirect'; to: string} | {kind: 'notFound'}` and `adminHref(host: string, path: string): string`.
- `requireRole` keeps its signature, with `Role`; `locals.adminUser` becomes `{id, username, name, role}`.

Rules: a session is valid only while its `version` equals the user's `session_version`. "Keep me signed in" lasts 30 days, otherwise 12 hours with a browser-session cookie. Sign-in accepts username or email. Rate limits stay as they are. Admin sections: `applications, messages, team, projects, feed, supporters, behind-the-scenes, settings, history, drafts, sign-in, invite, reset`.

- [ ] Write the failing tests:

```ts
expect(routeFor('admin.24fpsstudios.com','/')).toEqual({kind:'rewrite',to:'/admin'});
expect(routeFor('admin.24fpsstudios.com','/team')).toEqual({kind:'rewrite',to:'/admin/team'});
expect(routeFor('admin.24fpsstudios.com','/images/x.png')).toEqual({kind:'pass'});
expect(routeFor('admin.24fpsstudios.com','/about')).toEqual({kind:'redirect',to:'https://24fpsstudios.com/about'});
expect(routeFor('24fpsstudios.com','/admin')).toEqual({kind:'notFound'});
expect(routeFor('www.24fpsstudios.com','/api/admin/login')).toEqual({kind:'notFound'});
expect(routeFor('24fpsstudios.com','/team')).toEqual({kind:'pass'});
expect(routeFor('localhost','/admin/team')).toEqual({kind:'pass'});
expect(adminHref('admin.24fpsstudios.com','/team')).toBe('/team');
expect(adminHref('localhost','/team')).toBe('/admin/team');
```
  Sessions, with an in-memory KV: a new session reads back; a destroyed one reads `null`; a user whose `session_version` was raised is refused by `requireRole`.
- [ ] Run, expect failure. Implement. The middleware applies `routeFor`, then the session check. API routes keep the `/api/admin/` prefix on every host.
- [ ] Run tests, expect pass. Commit: `Move admin sessions to KV and serve the admin at its own host`.

### Task 4: Invites, password reset and first sign-in

**Files:** Create `src/lib/admin/tokens.ts`, `src/lib/admin/email.ts`, `src/pages/api/admin/password/{request,set}.ts`, `tests/admin/tokens.test.ts`, `tests/admin/email.test.ts`, `public/images/email/24fps-email-logo.png`.

**Interfaces, produces:**
- `issueToken(db, adminId, kind: 'invite'|'reset'): Promise<string>` (stores only a SHA-256 hash; voids earlier tokens of that kind)
- `useToken(db, raw, kind): Promise<{adminId} | null>`
- `signature(u: {name; roleLine}): string`, `accountEmail(kind: 'invite'|'reset', p): {subject; html}`
- `sendEmail(env, {to, subject, html}): Promise<{ok: true} | {ok: false; error: string}>`

Subjects: "You have been added to the 24fps admin", "Reset your 24fps admin password". Body and signature come from the prototype's `accountEmail` and `signature`. Links are `ADMIN_BASE_URL` + `/invite?token=` or `/reset?token=`.

- [ ] Write failing tests: a token works once; an invite at 7 days + 1s and a reset at 1 hour + 1s return `null`; an older token returns `null` after a newer one is issued; both subjects match exactly; names containing `<` are escaped; `sendEmail` returns `ok: false` on a non-2xx reply and on a thrown fetch.
- [ ] Run, expect failure. Implement. The reset request always answers with the same message, whether or not the account exists, and is rate limited by IP. Setting a password raises `session_version`, clears `must_change_password` and signs the person in.
- [ ] Run tests, expect pass. Commit: `Add invite and password reset emails`.

### Task 5: History and undo

**Files:** Create `src/lib/admin/diff.ts`, `src/lib/admin/history.ts`, `src/pages/api/admin/history/[id]/undo.ts`, `tests/admin/diff.test.ts`, `tests/admin/history.test.ts`.

**Interfaces, produces:**
- `type Change = {field: string; before: unknown; after: unknown}`
- `diff(saved: object, next: object, defaults?: object): Change[]`
- `record(db, {userId, section, itemType, itemId, summary, changes, noUndoReason?}): Promise<void>`
- `registerUndo(itemType: string, apply: (db, itemId: string, changes: Change[]) => Promise<void>): void`
- `undo(db, entryId, actorId): Promise<{ok: true} | {ok: false; reason: 'newer_change'|'not_undoable'|'already_undone'}>`, with `force?: boolean` as a fourth argument to pass the newer-change warning.

- [ ] Write failing tests: `diff({n:'Ama'},{n:'Ama'})` is empty; `'ama'` and `'Kofi'` are changes; a default never saved (`diff({}, {cols:3}, {cols:3})`) is empty; arrays compare by order; undo restores `before` and adds an entry naming who undid whose change; a newer change returns `newer_change` unless forced; a second undo returns `already_undone`.
- [ ] Run, expect failure. Implement. Never put password hashes or tokens in a diff.
- [ ] Run tests, expect pass. Commit: `Add change history and undo`.

### Task 6: Shell, shared form behaviour and sign-in screens

**Files:** Create `src/layouts/AdminLayout.astro`, `src/styles/admin/*.css`, `src/scripts/admin/{save-bar,fields,menu}.ts`, `src/pages/admin/{sign-in,invite,reset}.astro`, `tests/admin/save-bar.test.ts`. Replace `src/pages/admin/index.astro`. Delete the other old admin pages, `admin.zip`, `src/styles/admin-dashboard.css`, `src/scripts/blog-editor.ts` and the old admin API routes on this branch.

**Interfaces, produces:**
- `AdminLayout` props `{title: string; section: string}`; hides `data-admin` items from editors **on the server**.
- `snapshot(form: HTMLFormElement): string`, `watchForm(form, onSave: () => Promise<void>): void`
- `showErrors(form, errors: [selector: string, message: string][]): boolean`

Sections not built yet appear in the sidebar with an empty "Coming in a later stage" page. Resources stays greyed out. The "New" menu and search are stage 4.

- [ ] Write failing tests: a snapshot is equal again after clearing and retyping the same value; differs when only letter case changes.
- [ ] Run, expect failure. Port markup, styles and behaviour from the prototype. Run, expect pass.
- [ ] Check in the browser at desktop and 375px widths against the prototype: sign in, forgot password, invite, reset, first password, both expired screens.
- [ ] Commit: `Add new admin shell and sign-in screens`.

### Task 7: People and access, Your account

**Files:** Create `src/pages/admin/settings.astro`, `src/lib/admin/people.ts`, `src/pages/api/admin/people/{index,[id]}.ts`, `src/pages/api/admin/account.ts`, `tests/admin/people.test.ts`.

**Interfaces:** consumes `canManage`, `issueToken`, `accountEmail`, `sendEmail`, `record`, `diff`. Produces `validatePerson(input): [field, message][]`, `addPerson`, `updatePerson`, `resetPerson`, `removePerson`, `updateAccount`, each taking `(db, actor, ...)` and returning `{ok: true, ...} | {ok: false, status, error}`.

Behaviour is the handover's "Accounts, roles and sign-in" and "Settings". Without an email, the main admin or an admin types a first password and `must_change_password` is set. Username is locked after creation. Messages: "Add a full name and a username.", "This email address does not look right.", "Add your name.", "Add your role at 24fps.", "The new password needs at least 8 characters.", "The two passwords do not match.", "Enter your current password."

- [ ] Write failing tests: an editor gets 403 on every people function; an admin gets 403 acting on the main admin; nobody can create a second main admin or remove themselves; duplicate username or email (any letter case) is 409; a failed invite send still creates the person and returns `emailSent: false`; removing or resetting raises the session version or deletes the account; a wrong current password blocks a password change.
- [ ] Run, expect failure. Implement, with a resend button for invites. Profile photos wait for stage 2, when file storage is set up; show initials.
- [ ] Register undo for name and role changes. Adding, removing and password changes are recorded as not undoable.
- [ ] Run tests, expect pass. Commit: `Add People and access and Your account`.

### Task 8: History page and end-to-end check

**Files:** Create `src/pages/admin/history.astro`, `src/scripts/admin/history.ts`.

- [ ] Build the page from the prototype: grouped by day, filters for person and section, expandable was/now table, "Open it", undo with the newer-change warning. Editors are sent to the dashboard.
- [ ] `npm test` and `npm run build`, expect both to pass.
- [ ] Push `admin-rebuild`, then on the preview link sign in as each of the three test users and check: what each can see, add a person with and without email, reset, remove, undo.
- [ ] Commit any fixes: `Add History page`.
