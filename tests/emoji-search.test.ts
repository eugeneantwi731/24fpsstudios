// Finding an emoji by a word, in the chat's emoji panel.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const window: any = {};
new Function('window', readFileSync('src/admin-ui/emoji-search.js', 'utf8'))(window);
const all = ['😀', '😂', '❤️', '🔥', '🎬', '🎂', '🐶', '👍', '🇬🇭', '🇳🇬'];
const find = (q: string) => window.emojiFind(all, q);

test('a word, or the start of one, finds its emoji', () => {
  expect(find('fire')).toEqual(['🔥']);
  expect(find('LOV')).toContain('❤️');
  expect(find('thumbs up')).toEqual(['👍']);
  expect(find('film')).toEqual(['🎬']);
});

test('a flag is found by its country', () => {
  expect(find('ghana')).toEqual(['🇬🇭']);
});

test('only emoji this device has are offered, and nothing matches nonsense', () => {
  expect(find('pizza')).toEqual([]);
  expect(find('qqqq')).toEqual([]);
});
