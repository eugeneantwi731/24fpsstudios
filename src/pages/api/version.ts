// The release now on the server, which an app that has been open a while compares with its own.
import type { APIRoute } from 'astro';
import { RELEASE } from '../../lib/version';

export const prerender = false;

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ id: RELEASE.id }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
