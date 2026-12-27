// Files that arrive on an answer are kept in the private bucket and opened only from the admin.
import { uploadError } from '../crew/files';

export interface Kept { n: string; key: string }

export async function keepFiles(bucket: any, files: unknown): Promise<Kept[]> {
  const kept: Kept[] = [];
  if (!bucket || !Array.isArray(files)) return kept;
  for (const file of files.slice(0, 5)) {
    const name = String(file?.name ?? '').split(/[\\/]/).pop()!.replace(/[^\w .()-]+/g, '_').slice(-80);
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(String(file?.data ?? '')), (c) => c.charCodeAt(0)); } catch { continue; }
    if (uploadError(name, bytes.length)) continue;
    const key = `mail/${crypto.randomUUID()}/${name}`;
    await bucket.put(key, bytes);
    kept.push({ n: name, key });
  }
  return kept;
}
