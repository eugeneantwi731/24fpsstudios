import { describe, expect, it } from 'vitest';
import { checkUpload, fileKey, isAnswerKey, publicUrl, siteKey } from '../src/lib/public/files';
import { checkAnswers } from '../src/lib/public/forms';

describe('uploaded files', () => {
  it('takes only the kinds a question asks for, up to 10 MB', () => {
    expect(checkUpload({ type: 'image/png', size: 100 }, 'img')).toBe('');
    expect(checkUpload({ type: 'application/pdf', size: 100 }, 'img')).toMatch(/JPG or PNG/);
    expect(checkUpload({ type: 'text/html', size: 100 }, 'any')).toMatch(/cannot/);
    expect(checkUpload({ type: 'image/svg+xml', size: 100 }, 'any')).toMatch(/cannot/);
    expect(checkUpload({ type: 'video/mp4', size: 11 * 1024 * 1024 }, 'any')).toMatch(/10 MB/);
  });
  it('gives each file its own safe name', () => {
    const key = fileKey('answers/3', 'My CV (final).pdf', 'abc');
    expect(key).toBe('answers/3/abc/My-CV-final-.pdf');
    expect(isAnswerKey(key, 3)).toBe(false);
    expect(isAnswerKey('answers/3/0f8fad5b-d9cb-469f-a165-70867728950e/a.pdf', 3)).toBe(true);
    expect(isAnswerKey('answers/4/0f8fad5b-d9cb-469f-a165-70867728950e/a.pdf', 3)).toBe(false);
  });
  it('points public files at the files address', () => {
    expect(publicUrl({}, 'site/a.webp')).toBe('https://cdn.24fpsstudios.com/site/a.webp');
    expect(publicUrl({ FILES_URL: 'http://x/f/' }, 'a b.png')).toBe('http://x/f/a%20b.png');
  });
});

describe('a file question', () => {
  const form = { id: 3, fields: [{ id: 'cv', type: 'file', label: 'CV', req: true }] };
  const url = 'https://admin.24fpsstudios.com/api/admin/file/answers/3/0f8fad5b-d9cb-469f-a165-70867728950e/cv.pdf';
  it('keeps the link to a file uploaded to this form', () => {
    expect(checkAnswers(form, { cv: url })).toEqual({ ok: true, answers: { cv: url } });
  });
  it('refuses any other link', () => {
    expect(checkAnswers(form, { cv: 'https://evil.example/x' }).ok).toBe(false);
    expect(checkAnswers(form, {}).ok).toBe(false);
  });
});

describe('downloading a public file', () => {
  it('reads the key only from our own files address', () => {
    expect(siteKey({}, 'https://cdn.24fpsstudios.com/site/abc/my%20photo.webp')).toBe('site/abc/my photo.webp');
    expect(siteKey({}, 'https://evil.example/site/a.webp')).toBe('');
    expect(siteKey({}, 'https://cdn.24fpsstudios.com/answers/a.pdf')).toBe('');
  });
});
