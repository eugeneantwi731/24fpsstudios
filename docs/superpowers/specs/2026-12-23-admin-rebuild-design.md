# 24fps Admin rebuild: design

Date: 2026-12-23. Status: approved 2026-12-23.

The behaviour is specified in two files, which this document does not repeat:

- Handover: "24fps Admin developer handover (Copy).md" (sections, rules, data model)
- Prototype: `24fps-admin.html` (layout, wording, behaviour)

Both are currently in the owner's Downloads folder. Where they differ from this document, this document wins.

## Intent

A new admin that lets the crew run 24fpsstudios.com without touching code. It replaces the current admin completely. The blog is replaced by the Feed.

## Goals

- Everything in the handover, apart from Resources.
- One admin at `admin.24fpsstudios.com`.
- Existing data carried over: admin accounts, members, member submissions, join applications and blog posts.
- Roles enforced on the server.

## Not goals

- A Resources section.
- Improving the old admin while the new one is being built.
- Redesigning public pages beyond what the handover asks.

## Would count as failure

- Lost data, or people locked out after the swap.
- The join or member form stops accepting submissions.
- A draft, private note or hidden item appearing on the public site.

## Approaches

| Approach | Good | Cost |
| --- | --- | --- |
| Build on a separate branch, then swap (chosen) | The live site is untouched until the swap, and old code is removed in one go | Nothing improves live until the swap |
| Replace the live admin one section at a time | Each part arrives sooner | Old and new screens side by side, and mistakes show on the public site |

The owner chose the separate build.

## Addresses

- `admin.24fpsstudios.com/` is the dashboard, with sections at `/applications`, `/messages`, `/team`, `/projects`, `/feed` and so on.
- Several of those paths also exist on the public site, so the middleware maps requests by host name: on the admin host they are served from `src/pages/admin/`.
- `24fpsstudios.com/admin` is removed at the swap. It returns "not found", with no redirect.
- On localhost and preview links the admin stays under `/admin`, because there is no admin host name there.

## How it is built

- Astro server pages with small TypeScript modules, reusing the prototype's styles and markup. No new UI framework.
- Built once and shared: list and detail layout, save bar, field errors, block editor, history recording, permission check.
- Every write goes through a server endpoint that checks the role, validates, saves and records history.
- Supabase for data. New tables have row level security on with no public access, and public pages read them on the server.
- Sessions in Cloudflare KV, files in R2 at `cdn.24fpsstudios.com`, email through Brevo, replies through Cloudflare Email Routing (all as in the handover).
- Database changes are kept as SQL files in `supabase/migrations/`.

## Existing data

- Existing tables are kept and extended, not replaced. `join_submissions` serves as the handover's `applications`. Existing column names stay where they differ from the handover.
- Database changes before the swap only add things, so the old admin keeps working.
- Password hashes are kept, so everyone signs in with the same password. Sessions end at the swap.
- The owner's account becomes main admin. Other accounts keep their current role.
- Blog posts become Feed Articles. `/blog` and `/blog/<slug>` redirect to the matching Feed addresses.
- Existing member photos stay in Supabase Storage.

## Stages

All on the branch `admin-rebuild`. Each stage gets its own plan and is checked on a preview link before the next starts.

1. Foundation: layout, sign-in, account emails, three roles, People and access, Your account, History.
2. Team and Applications, including the member and join forms sharing the same rules.
3. Projects, then Feed, What's On and the public pages that read them.
4. Supporters, Behind the scenes, the rest of Settings, Dashboard, Drafts and search.
5. Messages, including the About page form and incoming replies.
6. Swap: run the data changes, deploy, verify, delete the old admin code and `admin.zip`.

## Testing

- The preview uses a separate test database, so trying things out cannot damage real data.
- Automated tests for the rules that are easy to get wrong: permissions, what counts as a change, how the What's On board is filled, and undo.
- Each stage is clicked through against the prototype.
- Before the swap, the data changes are rehearsed on a copy and the database is backed up.

## Needs the owner

Setting up these accounts and services, when their stage arrives: the test database (stage 1), KV (stage 1), Brevo (stage 1), R2 and `cdn.24fpsstudios.com` (stage 2), the reply address (stage 5).

## Left to the builder

File layout, component boundaries, table column types and endpoint shapes.
