// Crew's design and code, kept by the browser. The same for everyone, as the page itself is.
import type { APIRoute } from 'astro';
import { sendFile } from '../../../../lib/app-files';
import { crewShell } from '../../../crew/[...path]';

export const prerender = false;

export const GET: APIRoute = ({ params }) => {
  crewShell(true);
  crewShell(false);
  return sendFile(params.file!, 'public');
};
