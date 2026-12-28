import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const page: any = {};
new Function('window', readFileSync('src/admin-ui/typed-format.js', 'utf8'))(page);
const f = page.typedFormat as (html: string) => string;

describe('formatting from what is typed', () => {
  it('makes bold, italic and crossed out words', () => {
    expect(f('*Call time* is _early_, not ~late~.')).toBe('<b>Call time</b> is <i>early</i>, not <s>late</s>.');
  });
  it('leaves sums, file names and web addresses alone', () => {
    expect(f('2 * 3 * 4 and my_file_name')).toBe('2 * 3 * 4 and my_file_name');
    expect(f('see https://a.com/_x_ now')).toBe('see https://a.com/_x_ now');
    expect(f('<a href="https://a.com">*here*</a>')).toBe('<a href="https://a.com">*here*</a>');
  });
  it('makes a list from lines that start with a dash', () => {
    expect(f('Bring:<div>- lights</div><div>- *two* cameras</div><div>Thanks</div>'))
      .toBe('Bring:<ul><li>lights</li><li><b>two</b> cameras</li></ul>Thanks');
  });
});

it('leaves out the faded signs shown while typing', () => {
  expect(f('<b><span data-md="*">*</span>Hello<span data-md="*">*</span></b>\u200b there')).toBe('<b>Hello</b> there');
});
