import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { wholeLetters } from '../scripts/whole-letters.mjs';
import { passwordError } from '../src/lib/admin/password';
import { alreadyApplied } from '../src/lib/public/applied';
import { fakeDb } from './admin/fakes';

describe('initials from a name with an emoji', () => {
  const run = (code: string, name: string) => new Function('n', `return ${wholeLetters(code)}`)(name);

  it('keeps the emoji in one piece', () => {
    expect(run('n.split(" ").map(w=>w[0]).join("")', 'Ama 🎬')).toBe('A🎬');
    expect(run('n.split(/\\s+/).filter(Boolean).map((w) => w[0]).join("")', '🎬 Mensah')).toBe('🎬M');
    expect(run('(w=>w[0][0]+(w.length>1?w[w.length-1][0]:""))(n.split(" "))', 'Ama 🎬')).toBe('A🎬');
    expect(run('n.slice(0,2).toUpperCase()', 'A🎬')).toBe('A🎬');
  });

  it.each(['src/crew-ui/crew.html', 'src/admin-ui/admin.html', 'src/admin-ui/pages.js', 'src/admin-ui/overseer.js', 'src/lib/public/content.ts', 'src/components/admin/SetPassword.astro', 'src/pages/crew/[...path].ts'])('%s cuts no letter in half', (file) => {
    const code = readFileSync(file, 'utf8');
    expect(wholeLetters(code) === code).toBe(true);
  });
});

describe('a password of spaces', () => {
  it('is refused', () => {
    expect(passwordError('        ', '        ')).toMatch(/8 characters/);
  });
  it('still allows spaces between words', () => {
    expect(passwordError('two words here', 'two words here')).toBeNull();
  });
  it.each(['src/lib/admin/people.ts', 'src/lib/crew/accounts.ts', 'src/lib/crew/settings.ts'])('%s counts past the spaces', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/(password|next|first|newPassword \?\? ''\)|\?\? ''\))\.length < 8/i);
  });
});

describe('joining twice with one email', () => {
  const db = () => fakeDb({ join_submissions: [{ id: 1, email: 'ama@example.com', status: 'pending' }, { id: 2, email: 'kofi@example.com', status: 'rejected' }] });

  it('is noticed while the first is waiting, whatever the capitals', async () => {
    expect(await alreadyApplied(db(), ' Ama@Example.com ')).toBe(true);
  });
  it('lets someone turned down, or new, apply', async () => {
    expect(await alreadyApplied(db(), 'kofi@example.com')).toBe(false);
    expect(await alreadyApplied(db(), 'new@example.com')).toBe(false);
  });
});

describe('initials everywhere else', () => {
  it('take whole characters in every source file', async () => {
    const { globSync } = await import('node:fs');
    const cut = globSync('src/**/*.{ts,js,astro,html}').filter((f) => /[( ]w => w\[0\]|\(w\) => w\[0\]|\(w=>w\[0\]|\(w => w\[0\]/.test(readFileSync(f, 'utf8')));
    expect(cut).toEqual([]);
  });
});
