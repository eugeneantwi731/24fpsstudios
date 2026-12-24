// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

describe('cropping a photo', () => {
  beforeAll(() => { new Function(readFileSync('src/admin-ui/crop.js', 'utf8'))(); });
  const rect = (...a: number[]) => (window as any).cropRect(...a);

  it('starts on the middle square of a wide photo', () => {
    expect(rect(1200, 800, 280, 1, null, null)).toMatchObject({ sx: 200, sy: 0, side: 800 });
  });
  it('takes a smaller square when zoomed in', () => {
    expect(rect(1200, 800, 280, 2, null, null)).toMatchObject({ sx: 400, sy: 200, side: 400 });
  });
  it('never lets the photo be dragged off the square', () => {
    expect(rect(1200, 800, 280, 1, 9999, 9999)).toMatchObject({ sx: 0, sy: 0 });
    expect(rect(1200, 800, 280, 1, -9999, -9999)).toMatchObject({ sx: 400, sy: 0 });
  });
});
