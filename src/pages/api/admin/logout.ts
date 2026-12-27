import type { APIRoute } from 'astro';
import { signOutEverywhere } from '../../../lib/admin/enter';
import { adminHref } from '../../../lib/admin/routing';

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  await signOutEverywhere(ctx);
  return ctx.redirect(adminHref(ctx.url.hostname, '/sign-in'));
};
