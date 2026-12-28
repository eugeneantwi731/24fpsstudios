import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// more.js sizes an open chat to the room above the phone keyboard. A height set anywhere
// else on that panel wins over it and leaves the message box under the keyboard.
describe('the open chat on a phone', () => {
  it('has its height set in one place only', () => {
    const css = readFileSync('src/admin-ui/composer.css', 'utf8');
    expect(css.match(/\.ap-detail[^{}]*\{[^}]*(?<![-\w])height:/g) ?? []).toEqual([]);
  });
});
