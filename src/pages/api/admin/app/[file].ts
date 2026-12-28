// The admin's design and code, kept by the browser. Only for someone signed in, as the page itself is.
import type { APIRoute } from 'astro';
import { sendFile } from '../../../../lib/app-files';
import { adminShell } from '../../../admin/index';

export const prerender = false;

export const GET: APIRoute = ({ params }) => {
  adminShell(true);
  adminShell(false);
  return sendFile(params.file!, 'private');
};
