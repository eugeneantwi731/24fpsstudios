import { describe, expect, it } from 'vitest';
import { stickerMaker } from '../src/lib/sticker-maker';

// A new design upload that moved the maker would otherwise drop it from Admin chat without a word.
describe('sticker maker for the admin photo editor', () => {
  it('finds the maker in the Crew screens', () => {
    expect(stickerMaker).toContain('const SK_PRESETS=');
    expect(stickerMaker).toContain('function skSvg(');
    expect(stickerMaker).toContain('const BK_ASSET=');
    expect(() => new Function(stickerMaker)).not.toThrow();
  });
});
