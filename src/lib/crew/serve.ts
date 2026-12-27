// Sends one file from the private bucket, after the caller has checked who may open it.
import { inline, typeOf } from './files';

const missing = () => new Response('Not found.', { status: 404 });

export async function serveFile(bucket: any, key: string, request: Request): Promise<Response> {
  const info = await bucket?.head(key);
  if (!info) return missing();
  const name = key.slice(key.lastIndexOf('/') + 1);
  const type = typeOf(name) || 'application/octet-stream';
  const headers: Record<string, string> = {
    'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600', 'Accept-Ranges': 'bytes',
    'Content-Disposition': `${inline(type) ? 'inline' : 'attachment'}; filename="${name.replace(/"/g, '')}"`,
  };
  // Videos are played in pieces.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range) {
    const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : info.size - 1, info.size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
    const part = await bucket.get(key, { range: { offset: start, length: end - start + 1 } });
    return new Response(part.body, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': String(end - start + 1) } });
  }
  const file = await bucket.get(key);
  return new Response(file.body, { headers: { ...headers, 'Content-Length': String(info.size) } });
}
