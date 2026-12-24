// Files in Cloudflare R2. FILES is public (served from cdn.24fpsstudios.com);
// PRIVATE holds what people upload on forms, and only signed-in editors can open it.

export const MAX_BYTES = 10 * 1024 * 1024;
export const ANSWER_URL = 'https://admin.24fpsstudios.com/api/admin/file/';

const IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const OTHERS = ['application/pdf', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'application/zip', 'text/plain',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'];

/** Why a file cannot be taken, or nothing. Pages and SVGs are never taken: they can run code. */
export function checkUpload(file: { type: string; size: number }, accept = 'any'): string {
  if (accept === 'img' && !['image/jpeg', 'image/png'].includes(file.type)) return 'Use a JPG or PNG image.';
  if (accept === 'pdf' && file.type !== 'application/pdf') return 'Use a PDF.';
  if (![...IMAGES, ...OTHERS].includes(file.type)) return 'That kind of file cannot be uploaded.';
  return file.size > MAX_BYTES ? 'Keep the file under 10 MB.' : '';
}

export const fileKey = (folder: string, name: string, id: string = crypto.randomUUID()) =>
  `${folder}/${id}/${String(name).replace(/[^\w.-]+/g, '-').replace(/^[-.]+/, '').slice(-80) || 'file'}`;

export const isAnswerKey = (key: string, formId: number) => new RegExp(`^answers/${formId}/[0-9a-f-]{36}/[\\w.-]+$`).test(key);

export const publicUrl = (env: any, key: string) =>
  `${String(env?.FILES_URL || 'https://cdn.24fpsstudios.com').replace(/\/+$/, '')}/${key.split('/').map(encodeURIComponent).join('/')}`;

/** The bucket key behind a public file's address, or nothing if it is not one of ours. */
export function siteKey(env: any, url: string): string {
  const base = publicUrl(env, '');
  if (!url.startsWith(base)) return '';
  const key = decodeURIComponent(url.slice(base.length).split('?')[0]);
  return key.startsWith('site/') ? key : '';
}
