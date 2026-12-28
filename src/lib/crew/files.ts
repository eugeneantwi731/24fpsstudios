// Classroom files live in the private bucket. The type is decided by the file's
// ending, never by what the browser says, and nothing that can run is taken.

export const VIDEO_BYTES = 100 * 1024 * 1024;
export const FILE_BYTES = 10 * 1024 * 1024;

const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', weba: 'audio/webm', ogg: 'audio/ogg',
  zip: 'application/zip', blend: 'application/octet-stream', psd: 'application/octet-stream', ai: 'application/octet-stream',
  fbx: 'application/octet-stream', obj: 'application/octet-stream', txt: 'text/plain',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const ending = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

export const typeOf = (name: string) => TYPES[ending(name)] ?? '';
/** Shown in the page; everything else is downloaded. */
export const inline = (type: string) => /^(image|video|audio)\/|^application\/pdf$/.test(type);

export function uploadError(name: string, size: number): string {
  const type = typeOf(name);
  if (!type) return 'That kind of file cannot be uploaded.';
  if (!size) return 'That file is empty.';
  if (type.startsWith('video/')) return size > VIDEO_BYTES ? 'Too big. Videos can be up to 100 MB.' : '';
  return size > FILE_BYTES ? 'Too big. Images and files can be up to 10 MB.' : '';
}
