// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';

describe('image uploads in the admin', () => {
  const alerts: string[] = [];
  beforeAll(() => {
    vi.stubGlobal('alert', (m: string) => alerts.push(m));
    new Function(readFileSync('src/admin-ui/crop.js', 'utf8'))();
  });
  const rect = (...a: any[]) => (window as any).cropRect(...a);

  it('starts on the middle of the photo', () => {
    expect(rect(1200, 800, 280, 280, 1, null, null)).toMatchObject({ sx: 200, sy: 0, sw: 800, sh: 800 });
    expect(rect(1200, 800, 300, 200, 1, null, null)).toMatchObject({ sx: 0, sy: 0, sw: 1200, sh: 800 });
  });
  it('takes less of the photo when zoomed in', () => {
    expect(rect(1200, 800, 280, 280, 2, null, null)).toMatchObject({ sx: 400, sy: 200, sw: 400 });
  });
  it('never lets the photo be dragged out of the frame', () => {
    expect(rect(1200, 800, 280, 280, 1, 9999, 9999)).toMatchObject({ sx: 0, sy: 0 });
    expect(rect(1200, 800, 280, 280, 1, -9999, -9999)).toMatchObject({ sx: 400, sy: 0 });
  });

  const pick = (size: number, type: string, accept: string) => {
    document.body.innerHTML = `<input type="file" accept="${accept}">`;
    const input = document.querySelector('input')!, file = new File([new Uint8Array(size)], 'a', { type });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    const seen = vi.fn();
    input.addEventListener('change', seen);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return seen;
  };

  it('stops a picture over 5 MB before any screen sees it', () => {
    expect(pick(5 * 1024 * 1024 + 1, 'image/png', 'image/svg+xml,image/png')).not.toHaveBeenCalled();
    expect(alerts.at(-1)).toBe('Pictures must be under 5 MB. Choose a smaller one.');
  });
  it('leaves a small logo and other files alone', () => {
    expect(pick(10, 'image/png', 'image/svg+xml,image/png')).toHaveBeenCalled();
    expect(pick(6 * 1024 * 1024, 'application/pdf', '.pdf')).toHaveBeenCalled();
  });
});
